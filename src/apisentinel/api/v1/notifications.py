from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.api.deps import (
    WorkspaceContext,
    get_db_session,
    get_encryption,
    get_request_id,
    get_settings,
    require_workspace_role,
)
from apisentinel.common.enums import WorkspaceRole
from apisentinel.common.pagination import Page, PageParams
from apisentinel.config import Settings
from apisentinel.models.notification import NotificationChannel
from apisentinel.schemas.notification import (
    NotificationChannelCreateRequest,
    NotificationChannelResponse,
    NotificationChannelUpdateRequest,
    NotificationDeliveryResponse,
)
from apisentinel.security.encryption import EncryptionService
from apisentinel.services.audit_service import AuditService
from apisentinel.services.notification_service import NotificationService

router = APIRouter()


def _service(session: AsyncSession, settings: Settings, encryption: EncryptionService, request: Request) -> NotificationService:
    return NotificationService(session, settings, encryption, request.app.state.http_client)


def _to_response(channel: NotificationChannel, service: NotificationService) -> NotificationChannelResponse:
    return NotificationChannelResponse(
        id=channel.id,
        workspace_id=channel.workspace_id,
        name=channel.name,
        webhook_url=channel.webhook_url,
        secret_masked=service.mask_channel(channel),
        enabled=channel.enabled,
        created_at=channel.created_at,
    )


@router.get("", response_model=Page[NotificationChannelResponse])
async def list_channels(
    workspace_id: uuid.UUID,
    request: Request,
    page: int = 1,
    page_size: int = 20,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
    encryption: EncryptionService = Depends(get_encryption),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> Page[NotificationChannelResponse]:
    service = _service(session, settings, encryption, request)
    params = PageParams(page=page, page_size=page_size)
    channels, total = await service.list_in_workspace(workspace_id, params.offset, params.limit)
    return Page(
        items=[_to_response(channel, service) for channel in channels],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.post("", response_model=NotificationChannelResponse, status_code=201)
async def create_channel(
    workspace_id: uuid.UUID,
    payload: NotificationChannelCreateRequest,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
    encryption: EncryptionService = Depends(get_encryption),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.ADMIN)),
) -> NotificationChannelResponse:
    service = _service(session, settings, encryption, request)
    channel = await service.create_channel(
        workspace_id, payload.name, payload.webhook_url, payload.secret, payload.enabled
    )
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="notification_channel.created",
        entity_type="notification_channel",
        entity_id=str(channel.id),
        request_id=request_id,
    )
    return _to_response(channel, service)


@router.patch("/{channel_id}", response_model=NotificationChannelResponse)
async def update_channel(
    workspace_id: uuid.UUID,
    channel_id: uuid.UUID,
    payload: NotificationChannelUpdateRequest,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
    encryption: EncryptionService = Depends(get_encryption),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.ADMIN)),
) -> NotificationChannelResponse:
    service = _service(session, settings, encryption, request)
    channel = await service.get_in_workspace(workspace_id, channel_id)
    channel = await service.update_channel(
        channel, payload.name, payload.webhook_url, payload.secret, payload.enabled
    )
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="notification_channel.updated",
        entity_type="notification_channel",
        entity_id=str(channel_id),
        request_id=request_id,
    )
    return _to_response(channel, service)


@router.delete("/{channel_id}", status_code=204, response_model=None)
async def delete_channel(
    workspace_id: uuid.UUID,
    channel_id: uuid.UUID,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
    encryption: EncryptionService = Depends(get_encryption),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.ADMIN)),
) -> None:
    service = _service(session, settings, encryption, request)
    channel = await service.get_in_workspace(workspace_id, channel_id)
    await service.delete_channel(channel)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="notification_channel.deleted",
        entity_type="notification_channel",
        entity_id=str(channel_id),
        request_id=request_id,
    )


@router.get("/{channel_id}/deliveries", response_model=Page[NotificationDeliveryResponse])
async def list_deliveries(
    workspace_id: uuid.UUID,
    channel_id: uuid.UUID,
    request: Request,
    page: int = 1,
    page_size: int = 20,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
    encryption: EncryptionService = Depends(get_encryption),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> Page[NotificationDeliveryResponse]:
    service = _service(session, settings, encryption, request)
    await service.get_in_workspace(workspace_id, channel_id)
    params = PageParams(page=page, page_size=page_size)
    deliveries, total = await service.list_deliveries(channel_id, params.offset, params.limit)
    return Page(
        items=[NotificationDeliveryResponse.model_validate(item, from_attributes=True) for item in deliveries],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )
