from __future__ import annotations

import json
import socket
import ssl
import time
from dataclasses import dataclass
from typing import Any

import httpx

from apisentinel.common.enums import FailureCategory, HttpMethod
from apisentinel.common.errors import SsrfBlockedError
from apisentinel.config import Settings
from apisentinel.security.ssrf_guard import SsrfGuard


class CheckExecutionError(Exception):
    def __init__(self, category: FailureCategory, message: str) -> None:
        super().__init__(message)
        self.category = category
        self.message = message


@dataclass(frozen=True)
class HttpCheckOutcome:
    status_code: int
    body_text: str | None
    body_json: Any | None
    response_size_bytes: int
    duration_ms: int


def _build_pooled_client(settings: Settings) -> httpx.AsyncClient:
    limits = httpx.Limits(
        max_connections=settings.http_connection_limit,
        max_keepalive_connections=settings.http_connection_keepalive,
    )
    return httpx.AsyncClient(limits=limits, follow_redirects=False, verify=True)


class PinnedHttpClient:
    def __init__(self, settings: Settings, ssrf_guard: SsrfGuard) -> None:
        self._settings = settings
        self._ssrf_guard = ssrf_guard
        self._client = _build_pooled_client(settings)

    async def aclose(self) -> None:
        await self._client.aclose()

    async def deliver_webhook(
        self,
        *,
        url: str,
        headers: dict[str, str],
        body: bytes,
        timeout_seconds: int,
    ) -> int:
        try:
            pinned = await self._ssrf_guard.resolve_and_pin(url)
        except SsrfBlockedError as exc:
            raise CheckExecutionError(FailureCategory.CONNECTION_FAILURE, str(exc)) from exc

        request_headers = dict(headers)
        request_headers["Host"] = pinned.original_host
        extensions: dict[str, Any] = {}
        if pinned.scheme == "https":
            extensions["sni_hostname"] = pinned.original_host

        try:
            request = self._client.build_request(
                "POST",
                pinned.pinned_url,
                headers=request_headers,
                content=body,
                extensions=extensions,
                timeout=timeout_seconds,
            )
            response = await self._client.send(request)
        except httpx.HTTPError as exc:
            raise CheckExecutionError(FailureCategory.CONNECTION_FAILURE, str(exc)) from exc

        await response.aclose()
        return response.status_code

    async def perform_check(
        self,
        *,
        url: str,
        method: HttpMethod,
        headers: dict[str, str],
        body: str | None,
        timeout_seconds: int,
        follow_redirects: bool,
        max_response_bytes: int,
    ) -> HttpCheckOutcome:
        current_url = url
        redirects_followed = 0
        max_redirects = self._settings.ssrf_max_redirects

        while True:
            try:
                pinned = await self._ssrf_guard.resolve_and_pin(current_url)
            except SsrfBlockedError as exc:
                raise CheckExecutionError(FailureCategory.CONNECTION_FAILURE, str(exc)) from exc

            request_headers = dict(headers)
            request_headers["Host"] = pinned.original_host
            extensions: dict[str, Any] = {}
            if pinned.scheme == "https":
                extensions["sni_hostname"] = pinned.original_host

            started = time.monotonic()
            try:
                request = self._client.build_request(
                    method.value,
                    pinned.pinned_url,
                    headers=request_headers,
                    content=body.encode() if body else None,
                    extensions=extensions,
                    timeout=timeout_seconds,
                )
                response = await self._client.send(request, stream=True)
            except httpx.ConnectTimeout as exc:
                raise CheckExecutionError(FailureCategory.TIMEOUT, "connection timed out") from exc
            except httpx.PoolTimeout as exc:
                raise CheckExecutionError(
                    FailureCategory.TIMEOUT, "timed out waiting for a connection"
                ) from exc
            except ssl.SSLError as exc:
                raise CheckExecutionError(FailureCategory.TLS_FAILURE, str(exc)) from exc
            except httpx.ConnectError as exc:
                if isinstance(exc.__cause__, socket.gaierror):
                    raise CheckExecutionError(
                        FailureCategory.DNS_FAILURE, "dns resolution failed"
                    ) from exc
                raise CheckExecutionError(FailureCategory.CONNECTION_FAILURE, str(exc)) from exc
            except httpx.RemoteProtocolError as exc:
                raise CheckExecutionError(FailureCategory.INVALID_RESPONSE, str(exc)) from exc
            except httpx.TimeoutException as exc:
                raise CheckExecutionError(FailureCategory.TIMEOUT, "request timed out") from exc
            except httpx.HTTPError as exc:
                raise CheckExecutionError(FailureCategory.CONNECTION_FAILURE, str(exc)) from exc

            if response.is_redirect and follow_redirects and redirects_followed < max_redirects:
                location = response.headers.get("location")
                await response.aclose()
                if not location:
                    raise CheckExecutionError(
                        FailureCategory.INVALID_RESPONSE, "redirect missing location header"
                    )
                current_url = str(httpx.URL(pinned.pinned_url).join(location))
                current_url = current_url.replace(pinned.resolved_ip, pinned.original_host, 1)
                redirects_followed += 1
                continue

            body_bytes = bytearray()
            try:
                async for chunk in response.aiter_bytes():
                    body_bytes.extend(chunk)
                    if len(body_bytes) > max_response_bytes:
                        break
            finally:
                await response.aclose()

            duration_ms = int((time.monotonic() - started) * 1000)
            try:
                body_text: str | None = bytes(body_bytes).decode(
                    response.encoding or "utf-8", errors="replace"
                )
            except (LookupError, UnicodeDecodeError):
                body_text = None

            body_json: Any | None = None
            if body_text:
                try:
                    body_json = json.loads(body_text)
                except (json.JSONDecodeError, ValueError):
                    body_json = None

            return HttpCheckOutcome(
                status_code=response.status_code,
                body_text=body_text,
                body_json=body_json,
                response_size_bytes=len(body_bytes),
                duration_ms=duration_ms,
            )
