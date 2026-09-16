from __future__ import annotations

import uuid
from collections.abc import AsyncIterator

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.auth.dependencies import require_minimum_role
from apisentinel.auth.service import AuthService
from apisentinel.common.enums import WorkspaceRole
from apisentinel.common.errors import ApiSentinelError, AuthenticationError
from apisentinel.config import Settings
from apisentinel.models.user import User
from apisentinel.models.workspace import WorkspaceMember
from apisentinel.security.encryption import EncryptionService
from apisentinel.security.rate_limit import InMemoryRateLimiter
from apisentinel.services.workspace_service import WorkspaceService

_bearer_scheme = HTTPBearer(auto_error=False)


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_encryption(request: Request) -> EncryptionService:
    return request.app.state.encryption


async def get_db_session(request: Request) -> AsyncIterator[AsyncSession]:
    database = request.app.state.database
    async with database.session() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


def get_request_id(request: Request) -> str | None:
    return getattr(request.state, "request_id", None)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
) -> User:
    if credentials is None:
        raise AuthenticationError("authentication credentials were not provided")
    auth_service = AuthService(session, settings)
    try:
        return await auth_service.get_user_from_access_token(credentials.credentials)
    except ApiSentinelError:
        raise
    except Exception as exc:
        raise AuthenticationError("invalid or expired token") from exc


class WorkspaceContext:
    def __init__(self, workspace_id: uuid.UUID, membership: WorkspaceMember, user: User) -> None:
        self.workspace_id = workspace_id
        self.membership = membership
        self.user = user


def require_workspace_role(minimum_role: WorkspaceRole):
    async def _dependency(
        workspace_id: uuid.UUID,
        current_user: User = Depends(get_current_user),
        session: AsyncSession = Depends(get_db_session),
    ) -> WorkspaceContext:
        workspace_service = WorkspaceService(session)
        membership = await workspace_service.get_membership(workspace_id, current_user.id)
        if membership is None:
            raise HTTPException(status_code=404, detail="workspace not found")
        require_minimum_role(membership.role, minimum_role)
        return WorkspaceContext(workspace_id, membership, current_user)

    return _dependency


def get_rate_limiter(request: Request, name: str) -> InMemoryRateLimiter:
    limiters: dict[str, InMemoryRateLimiter] = request.app.state.rate_limiters
    return limiters[name]


def enforce_auth_rate_limit(request: Request) -> None:
    limiter = get_rate_limiter(request, "auth")
    client_key = request.client.host if request.client else "unknown"
    if not limiter.allow(client_key):
        raise HTTPException(status_code=429, detail="too many authentication attempts")


def enforce_check_rate_limit(request: Request) -> None:
    limiter = get_rate_limiter(request, "check")
    client_key = request.client.host if request.client else "unknown"
    if not limiter.allow(client_key):
        raise HTTPException(status_code=429, detail="too many manual check requests")
