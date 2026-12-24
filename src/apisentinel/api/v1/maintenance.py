from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.api.deps import (
    WorkspaceContext,
    get_db_session,
    get_request_id,
    require_workspace_role,
)
from apisentinel.common.enums import WorkspaceRole
from apisentinel.common.pagination import Page, PageParams
from apisentinel.schemas.maintenance import (
    MaintenanceWindowCreateRequest,
    MaintenanceWindowResponse,
    MaintenanceWindowUpdateRequest,
)
from apisentinel.services.audit_service import AuditService
from apisentinel.services.maintenance_service import MaintenanceService

router = APIRouter()


@router.get("", response_model=Page[MaintenanceWindowResponse])
async def list_windows(
    workspace_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> Page[MaintenanceWindowResponse]:
    service = MaintenanceService(session)
    params = PageParams(page=page, page_size=page_size)
    windows, total = await service.list_in_workspace(workspace_id, params.offset, params.limit)
    return Page(
        items=[MaintenanceWindowResponse.model_validate(item, from_attributes=True) for item in windows],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.post("", response_model=MaintenanceWindowResponse, status_code=201)
async def create_window(
    workspace_id: uuid.UUID,
    payload: MaintenanceWindowCreateRequest,
    session: AsyncSession = Depends(get_db_session),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.EDITOR)),
) -> MaintenanceWindowResponse:
    service = MaintenanceService(session)
    window = await service.create(workspace_id, payload)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="maintenance_window.created",
        entity_type="maintenance_window",
        entity_id=str(window.id),
        request_id=request_id,
    )
    return MaintenanceWindowResponse.model_validate(window, from_attributes=True)


@router.patch("/{window_id}", response_model=MaintenanceWindowResponse)
async def update_window(
    workspace_id: uuid.UUID,
    window_id: uuid.UUID,
    payload: MaintenanceWindowUpdateRequest,
    session: AsyncSession = Depends(get_db_session),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.EDITOR)),
) -> MaintenanceWindowResponse:
    service = MaintenanceService(session)
    window = await service.get_in_workspace(workspace_id, window_id)
    window = await service.update(window, payload)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="maintenance_window.updated",
        entity_type="maintenance_window",
        entity_id=str(window_id),
        request_id=request_id,
    )
    return MaintenanceWindowResponse.model_validate(window, from_attributes=True)


@router.delete("/{window_id}", status_code=204, response_model=None)
async def delete_window(
    workspace_id: uuid.UUID,
    window_id: uuid.UUID,
    session: AsyncSession = Depends(get_db_session),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.EDITOR)),
) -> None:
    service = MaintenanceService(session)
    window = await service.get_in_workspace(workspace_id, window_id)
    await service.delete(window)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="maintenance_window.deleted",
        entity_type="maintenance_window",
        entity_id=str(window_id),
        request_id=request_id,
    )
