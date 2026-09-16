from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import datetime

from apisentinel.common.enums import FailureCategory, HttpMethod
from apisentinel.common.time import utcnow
from apisentinel.domain.assertions import evaluate_json_path_assertion, evaluate_substring_assertion
from apisentinel.monitoring.http_client import CheckExecutionError, PinnedHttpClient


@dataclass(frozen=True)
class CheckExecutionResult:
    started_at: datetime
    completed_at: datetime
    duration_ms: int
    http_status_code: int | None
    success: bool
    failure_category: FailureCategory | None
    failure_message: str | None
    retry_count: int
    response_size_bytes: int | None
    assertion_results: dict = field(default_factory=dict)
    is_slow: bool = False


@dataclass(frozen=True)
class CheckSpec:
    url: str
    method: HttpMethod
    headers: dict[str, str]
    body: str | None
    timeout_seconds: int
    retry_attempts: int
    retry_delay_seconds: int
    expected_status_codes: list[int]
    max_response_time_ms: int
    body_assertion_substring: str | None
    json_path_assertion_path: str | None
    json_path_assertion_value: str | None
    follow_redirects: bool
    max_response_bytes: int


class CheckExecutor:
    def __init__(self, http_client: PinnedHttpClient) -> None:
        self._http_client = http_client

    async def execute(self, spec: CheckSpec) -> CheckExecutionResult:
        started_at = utcnow()
        attempt = 0
        last_category: FailureCategory | None = None
        last_message: str | None = None

        while True:
            try:
                outcome = await self._http_client.perform_check(
                    url=spec.url,
                    method=spec.method,
                    headers=spec.headers,
                    body=spec.body,
                    timeout_seconds=spec.timeout_seconds,
                    follow_redirects=spec.follow_redirects,
                    max_response_bytes=spec.max_response_bytes,
                )
            except CheckExecutionError as exc:
                last_category = exc.category
                last_message = exc.message
                if attempt < spec.retry_attempts:
                    attempt += 1
                    await asyncio.sleep(spec.retry_delay_seconds)
                    continue
                completed_at = utcnow()
                return CheckExecutionResult(
                    started_at=started_at,
                    completed_at=completed_at,
                    duration_ms=int((completed_at - started_at).total_seconds() * 1000),
                    http_status_code=None,
                    success=False,
                    failure_category=last_category,
                    failure_message=last_message,
                    retry_count=attempt,
                    response_size_bytes=None,
                )
            except Exception as exc:  # noqa: BLE001
                if attempt < spec.retry_attempts:
                    attempt += 1
                    await asyncio.sleep(spec.retry_delay_seconds)
                    continue
                completed_at = utcnow()
                return CheckExecutionResult(
                    started_at=started_at,
                    completed_at=completed_at,
                    duration_ms=int((completed_at - started_at).total_seconds() * 1000),
                    http_status_code=None,
                    success=False,
                    failure_category=FailureCategory.INTERNAL_CHECK_FAILURE,
                    failure_message=str(exc),
                    retry_count=attempt,
                    response_size_bytes=None,
                )

            completed_at = utcnow()
            assertion_results: dict = {}

            if outcome.status_code not in spec.expected_status_codes:
                if attempt < spec.retry_attempts:
                    attempt += 1
                    await asyncio.sleep(spec.retry_delay_seconds)
                    continue
                return CheckExecutionResult(
                    started_at=started_at,
                    completed_at=completed_at,
                    duration_ms=outcome.duration_ms,
                    http_status_code=outcome.status_code,
                    success=False,
                    failure_category=FailureCategory.UNEXPECTED_STATUS,
                    failure_message=f"unexpected status code {outcome.status_code}",
                    retry_count=attempt,
                    response_size_bytes=outcome.response_size_bytes,
                )

            substring_outcome = evaluate_substring_assertion(
                outcome.body_text, spec.body_assertion_substring
            )
            assertion_results["substring"] = substring_outcome.passed
            json_path_outcome = evaluate_json_path_assertion(
                outcome.body_json, spec.json_path_assertion_path, spec.json_path_assertion_value
            )
            assertion_results["json_path"] = json_path_outcome.passed

            if not substring_outcome.passed or not json_path_outcome.passed:
                if attempt < spec.retry_attempts:
                    attempt += 1
                    await asyncio.sleep(spec.retry_delay_seconds)
                    continue
                reason = substring_outcome.reason or json_path_outcome.reason
                return CheckExecutionResult(
                    started_at=started_at,
                    completed_at=completed_at,
                    duration_ms=outcome.duration_ms,
                    http_status_code=outcome.status_code,
                    success=False,
                    failure_category=FailureCategory.CONTENT_ASSERTION_FAILURE,
                    failure_message=reason,
                    retry_count=attempt,
                    response_size_bytes=outcome.response_size_bytes,
                    assertion_results=assertion_results,
                )

            is_slow = outcome.duration_ms > spec.max_response_time_ms
            return CheckExecutionResult(
                started_at=started_at,
                completed_at=completed_at,
                duration_ms=outcome.duration_ms,
                http_status_code=outcome.status_code,
                success=True,
                failure_category=FailureCategory.RESPONSE_TOO_SLOW if is_slow else None,
                failure_message="response exceeded max_response_time_ms" if is_slow else None,
                retry_count=attempt,
                response_size_bytes=outcome.response_size_bytes,
                assertion_results=assertion_results,
                is_slow=is_slow,
            )
