from __future__ import annotations

import uuid
from datetime import timedelta
from enum import StrEnum
from typing import Any

import jwt

from apisentinel.common.errors import AuthenticationError
from apisentinel.common.time import utcnow
from apisentinel.config import Settings


class TokenType(StrEnum):
    ACCESS = "access"
    REFRESH = "refresh"


def create_access_token(settings: Settings, user_id: uuid.UUID) -> str:
    return _create_token(settings, user_id, TokenType.ACCESS, timedelta(minutes=settings.jwt_access_token_minutes))


def create_refresh_token(settings: Settings, user_id: uuid.UUID, jti: uuid.UUID) -> str:
    payload_extra = {"jti": str(jti)}
    return _create_token(
        settings, user_id, TokenType.REFRESH, timedelta(days=settings.jwt_refresh_token_days), payload_extra
    )


def _create_token(
    settings: Settings,
    user_id: uuid.UUID,
    token_type: TokenType,
    lifetime: timedelta,
    extra: dict[str, Any] | None = None,
) -> str:
    now = utcnow()
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "type": token_type.value,
        "iat": int(now.timestamp()),
        "exp": int((now + lifetime).timestamp()),
    }
    if extra:
        payload.update(extra)
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_token(settings: Settings, token: str, expected_type: TokenType) -> dict[str, Any]:
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError as exc:
        raise AuthenticationError("invalid or expired token") from exc
    if payload.get("type") != expected_type.value:
        raise AuthenticationError("invalid or expired token")
    return payload
