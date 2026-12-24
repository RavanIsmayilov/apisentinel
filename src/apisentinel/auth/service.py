from __future__ import annotations

import hashlib
import uuid
from datetime import timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.common.errors import AuthenticationError, ConflictError
from apisentinel.common.time import utcnow
from apisentinel.config import Settings
from apisentinel.models.refresh_token import RefreshToken
from apisentinel.models.user import User
from apisentinel.repositories.refresh_token import RefreshTokenRepository
from apisentinel.repositories.user import UserRepository
from apisentinel.security.jwt import (
    TokenType,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from apisentinel.security.passwords import hash_password, verify_password


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class AuthService:
    def __init__(self, session: AsyncSession, settings: Settings) -> None:
        self._session = session
        self._settings = settings
        self._users = UserRepository(session)
        self._refresh_tokens = RefreshTokenRepository(session)

    async def register(self, email: str, password: str, full_name: str) -> User:
        normalized_email = email.lower()
        existing = await self._users.get_by_email(normalized_email)
        if existing is not None:
            raise ConflictError("an account with this email already exists")
        user = User(
            email=normalized_email,
            password_hash=hash_password(password),
            full_name=full_name,
        )
        return await self._users.add(user)

    async def authenticate(self, email: str, password: str) -> User:
        user = await self._users.get_by_email(email.lower())
        if user is None or not user.is_active or not verify_password(password, user.password_hash):
            raise AuthenticationError("invalid email or password")
        user.last_login_at = utcnow()
        return user

    async def issue_token_pair(self, user: User) -> tuple[str, str]:
        access_token = create_access_token(self._settings, user.id)
        jti = uuid.uuid4()
        refresh_token = create_refresh_token(self._settings, user.id, jti)
        record = RefreshToken(
            id=jti,
            user_id=user.id,
            token_hash=_hash_token(refresh_token),
            expires_at=utcnow() + timedelta(days=self._settings.jwt_refresh_token_days),
        )
        await self._refresh_tokens.add(record)
        return access_token, refresh_token

    async def rotate_refresh_token(self, refresh_token: str) -> tuple[str, str]:
        payload = decode_token(self._settings, refresh_token, TokenType.REFRESH)
        token_hash = _hash_token(refresh_token)
        record = await self._refresh_tokens.get_by_token_hash(token_hash)
        if record is None or not record.is_active or record.expires_at < utcnow():
            raise AuthenticationError("invalid or expired token")
        user = await self._users.get_by_id(uuid.UUID(payload["sub"]))
        if user is None or not user.is_active:
            raise AuthenticationError("invalid or expired token")

        record.revoked_at = utcnow()
        new_access_token = create_access_token(self._settings, user.id)
        new_jti = uuid.uuid4()
        new_refresh_token = create_refresh_token(self._settings, user.id, new_jti)
        new_record = RefreshToken(
            id=new_jti,
            user_id=user.id,
            token_hash=_hash_token(new_refresh_token),
            expires_at=utcnow() + timedelta(days=self._settings.jwt_refresh_token_days),
        )
        await self._refresh_tokens.add(new_record)
        record.replaced_by_id = new_record.id
        return new_access_token, new_refresh_token

    async def revoke_refresh_token(self, refresh_token: str) -> None:
        token_hash = _hash_token(refresh_token)
        record = await self._refresh_tokens.get_by_token_hash(token_hash)
        if record is not None and record.is_active:
            record.revoked_at = utcnow()

    async def get_user_from_access_token(self, access_token: str) -> User:
        payload = decode_token(self._settings, access_token, TokenType.ACCESS)
        user = await self._users.get_by_id(uuid.UUID(payload["sub"]))
        if user is None or not user.is_active:
            raise AuthenticationError("invalid or expired token")
        return user
