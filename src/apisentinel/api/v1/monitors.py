from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.api.deps import (
    WorkspaceContext,
    get_db_session,
    get_encryption,
    get_request_id,
    require_workspace_role,
)
from apisentinel.common.enums import WorkspaceRole
from apisentinel.common.pagination import Page, PageParams
from apisentinel.metrics import forget_monitor
from apisentinel.models.monitor import Monitor
from apisentinel.schemas.monitor import (
    MonitorCreateRequest,
    MonitorHeaderResponse,
    MonitorResponse,
    MonitorUpdateRequest,
)
from apisentinel.security.encryption import EncryptionService
from apisentinel.services.audit_service import AuditService
from apisentinel.services.monitor_service import MonitorService

router = APIRouter()


def _to_response(monitor: Monitor, service: MonitorService) -> MonitorResponse:
    return MonitorResponse(
        id=monitor.id,
        workspace_id=monitor.workspace_id,
        name=monitor.name,
        description=monitor.description,
        target_url=monitor.target_url,
        http_method=monitor.http_method,
        headers=[
            MonitorHeaderResponse(
                id=header.id,
                name=header.name,
                value=service.mask_header_value(header),
                is_sensitive=header.is_sensitive,
            )
            for header in monitor.headers
        ],
        interval_seconds=monitor.interval_seconds,
        timeout_seconds=monitor.timeout_seconds,
        retry_attempts=monitor.retry_attempts,
        retry_delay_seconds=monitor.retry_delay_seconds,
        expected_status_codes=monitor.expected_status_codes,
        max_response_time_ms=monitor.max_response_time_ms,
        body_assertion_substring=monitor.body_assertion_substring,
        json_path_assertion_path=monitor.json_path_assertion_path,
        json_path_assertion_value=monitor.json_path_assertion_value,
        follow_redirects=monitor.follow_redirects,
        enabled=monitor.enabled,
        incident_confirmation_threshold=monitor.incident_confirmation_threshold,
        recovery_confirmation_threshold=monitor.recovery_confirmation_threshold,
        current_state=monitor.current_state,
        notification_channel_ids=[link.notification_channel_id for link in monitor.notification_channels],
        created_at=monitor.created_at,
        updated_at=monitor.updated_at,
    )


@router.get("", response_model=Page[MonitorResponse])
async def list_monitors(
    workspace_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    enabled: bool | None = None,
    session: AsyncSession = Depends(get_db_session),
    encryption: EncryptionService = Depends(get_encryption),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> Page[MonitorResponse]:
    service = MonitorService(session, encryption)
    params = PageParams(page=page, page_size=page_size)
    monitors, total = await service.list_in_workspace(workspace_id, params.offset, params.limit, enabled)
    return Page(
        items=[_to_response(monitor, service) for monitor in monitors],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.post("", response_model=MonitorResponse, status_code=201)
async def create_monitor(
    workspace_id: uuid.UUID,
    payload: MonitorCreateRequest,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    encryption: EncryptionService = Depends(get_encryption),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.EDITOR)),
) -> MonitorResponse:
    service = MonitorService(session, encryption)
    monitor = await service.create_monitor(workspace_id, payload)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="monitor.created",
        entity_type="monitor",
        entity_id=str(monitor.id),
        request_id=request_id,
    )
    # The scheduler reads the monitor in its own transaction.
    await session.commit()
    request.app.state.scheduler.notify_monitor_upserted(monitor)
    if not monitor.enabled:
        forget_monitor(str(monitor.id))
    return _to_response(monitor, service)


@router.get("/{monitor_id}", response_model=MonitorResponse)
async def get_monitor(
    workspace_id: uuid.UUID,
    monitor_id: uuid.UUID,
    session: AsyncSession = Depends(get_db_session),
    encryption: EncryptionService = Depends(get_encryption),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> MonitorResponse:
    service = MonitorService(session, encryption)
    monitor = await service.get_in_workspace(workspace_id, monitor_id)
    return _to_response(monitor, service)


@router.patch("/{monitor_id}", response_model=MonitorResponse)
async def update_monitor(
    workspace_id: uuid.UUID,
    monitor_id: uuid.UUID,
    payload: MonitorUpdateRequest,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    encryption: EncryptionService = Depends(get_encryption),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.EDITOR)),
) -> MonitorResponse:
    service = MonitorService(session, encryption)
    monitor = await service.get_in_workspace(workspace_id, monitor_id)
    monitor = await service.update_monitor(monitor, payload)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="monitor.updated",
        entity_type="monitor",
        entity_id=str(monitor.id),
        request_id=request_id,
    )
    # The scheduler reads the monitor in its own transaction.
    await session.commit()
    request.app.state.scheduler.notify_monitor_upserted(monitor)
    if not monitor.enabled:
        forget_monitor(str(monitor.id))
    return _to_response(monitor, service)


@router.delete("/{monitor_id}", status_code=204, response_model=None)
async def delete_monitor(
    workspace_id: uuid.UUID,
    monitor_id: uuid.UUID,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    encryption: EncryptionService = Depends(get_encryption),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.ADMIN)),
) -> None:
    service = MonitorService(session, encryption)
    monitor = await service.get_in_workspace(workspace_id, monitor_id)
    await service.delete_monitor(monitor)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="monitor.deleted",
        entity_type="monitor",
        entity_id=str(monitor_id),
        request_id=request_id,
    )
    await session.commit()
    request.app.state.scheduler.notify_monitor_deleted(monitor_id)
    forget_monitor(str(monitor_id))
