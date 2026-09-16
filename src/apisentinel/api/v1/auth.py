from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.api.deps import (
    enforce_auth_rate_limit,
    get_current_user,
    get_db_session,
    get_request_id,
    get_settings,
)
from apisentinel.auth.service import AuthService
from apisentinel.config import Settings
from apisentinel.models.user import User
from apisentinel.schemas.auth import (
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    RegisterRequest,
    TokenPairResponse,
    UserResponse,
)
from apisentinel.services.audit_service import AuditService

router = APIRouter()


@router.post("/register", response_model=UserResponse, status_code=201)
async def register(
    payload: RegisterRequest,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
    request_id: str | None = Depends(get_request_id),
    _rate_limit: None = Depends(enforce_auth_rate_limit),
) -> UserResponse:
    auth_service = AuthService(session, settings)
    user = await auth_service.register(payload.email, payload.password, payload.full_name)
    audit_service = AuditService(session)
    await audit_service.record(
        actor_id=user.id,
        workspace_id=None,
        action="user.registered",
        entity_type="user",
        entity_id=str(user.id),
        request_id=request_id,
    )
    return UserResponse.model_validate(user, from_attributes=True)


@router.post("/login", response_model=TokenPairResponse)
async def login(
    payload: LoginRequest,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
    request_id: str | None = Depends(get_request_id),
    _rate_limit: None = Depends(enforce_auth_rate_limit),
) -> TokenPairResponse:
    auth_service = AuthService(session, settings)
    user = await auth_service.authenticate(payload.email, payload.password)
    access_token, refresh_token = await auth_service.issue_token_pair(user)
    audit_service = AuditService(session)
    await audit_service.record(
        actor_id=user.id,
        workspace_id=None,
        action="user.logged_in",
        entity_type="user",
        entity_id=str(user.id),
        request_id=request_id,
    )
    return TokenPairResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/refresh", response_model=TokenPairResponse)
async def refresh(
    payload: RefreshRequest,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
) -> TokenPairResponse:
    auth_service = AuthService(session, settings)
    access_token, refresh_token = await auth_service.rotate_refresh_token(payload.refresh_token)
    return TokenPairResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/logout", status_code=204, response_model=None)
async def logout(
    payload: LogoutRequest,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
) -> None:
    auth_service = AuthService(session, settings)
    await auth_service.revoke_refresh_token(payload.refresh_token)


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user, from_attributes=True)
