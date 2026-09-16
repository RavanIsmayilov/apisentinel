from __future__ import annotations

import asyncio
import ipaddress
import socket
from dataclasses import dataclass
from urllib.parse import urlsplit

from apisentinel.common.errors import SsrfBlockedError
from apisentinel.config import Settings

_METADATA_HOSTS = {"metadata.google.internal"}


@dataclass(frozen=True)
class PinnedDestination:
    scheme: str
    original_host: str
    resolved_ip: str
    port: int
    path_and_query: str

    @property
    def pinned_url(self) -> str:
        host_part = f"[{self.resolved_ip}]" if ":" in self.resolved_ip else self.resolved_ip
        return f"{self.scheme}://{host_part}:{self.port}{self.path_and_query}"


class SsrfGuard:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def validate_scheme_and_credentials(self, url: str) -> None:
        parts = urlsplit(url)
        if parts.scheme not in ("http", "https"):
            raise SsrfBlockedError("only http and https schemes are allowed")
        if parts.username or parts.password:
            raise SsrfBlockedError("URLs with embedded credentials are not allowed")
        if not parts.hostname:
            raise SsrfBlockedError("URL is missing a hostname")

    def validate_port(self, port: int) -> None:
        if self._settings.ssrf_allow_private_networks:
            return
        for low, high in self._settings.allowed_ports_ranges:
            if low <= port <= high:
                return
        raise SsrfBlockedError("destination port is not permitted by policy")

    def validate_ip_address(self, ip_text: str) -> ipaddress.IPv4Address | ipaddress.IPv6Address:
        address = ipaddress.ip_address(ip_text)
        if self._settings.ssrf_allow_private_networks:
            return address
        if (
            address.is_loopback
            or address.is_private
            or address.is_link_local
            or address.is_multicast
            or address.is_reserved
            or address.is_unspecified
        ):
            raise SsrfBlockedError("destination address is not publicly routable")
        return address

    async def resolve_and_pin(self, url: str) -> PinnedDestination:
        self.validate_scheme_and_credentials(url)
        parts = urlsplit(url)
        hostname = parts.hostname
        assert hostname is not None
        if hostname.lower() in _METADATA_HOSTS:
            raise SsrfBlockedError("destination host is blocked by policy")
        port = parts.port or (443 if parts.scheme == "https" else 80)
        self.validate_port(port)
        try:
            infos = await asyncio.to_thread(
                socket.getaddrinfo, hostname, port, type=socket.SOCK_STREAM
            )
        except socket.gaierror as exc:
            raise SsrfBlockedError("destination host could not be resolved") from exc
        if not infos:
            raise SsrfBlockedError("destination host could not be resolved")
        resolved_ip = infos[0][4][0]
        self.validate_ip_address(resolved_ip)
        path_and_query = parts.path or "/"
        if parts.query:
            path_and_query = f"{path_and_query}?{parts.query}"
        return PinnedDestination(
            scheme=parts.scheme,
            original_host=hostname,
            resolved_ip=resolved_ip,
            port=port,
            path_and_query=path_and_query,
        )
