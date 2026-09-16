from __future__ import annotations


class ApiSentinelError(Exception):
    status_code = 500
    error_code = "internal_error"

    def __init__(self, message: str, *, details: dict | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details or {}


class NotFoundError(ApiSentinelError):
    status_code = 404
    error_code = "not_found"


class ConflictError(ApiSentinelError):
    status_code = 409
    error_code = "conflict"


class ValidationFailedError(ApiSentinelError):
    status_code = 422
    error_code = "validation_failed"


class AuthenticationError(ApiSentinelError):
    status_code = 401
    error_code = "authentication_failed"


class AuthorizationError(ApiSentinelError):
    status_code = 403
    error_code = "forbidden"


class RateLimitedError(ApiSentinelError):
    status_code = 429
    error_code = "rate_limited"


class SsrfBlockedError(ApiSentinelError):
    status_code = 422
    error_code = "destination_blocked"
