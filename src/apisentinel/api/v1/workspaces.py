from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.api.deps import (
    WorkspaceContext,
    get_current_user,
    get_db_session,
    get_request_id,
    require_workspace_role,
)
from apisentinel.common.enums import WorkspaceRole
from apisentinel.models.user import User
from apisentinel.schemas.workspace import (
    WorkspaceCreateRequest,
    WorkspaceResponse,
    WorkspaceUpdateRequest,
)
from apisentinel.services.audit_service import AuditService
from apisentinel.services.workspace_service import WorkspaceService

router = APIRouter()


@router.post("", response_model=WorkspaceResponse, status_code=201)
async def create_workspace(
    payload: WorkspaceCreateRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
    request_id: str | None = Depends(get_request_id),
) -> WorkspaceResponse:
    service = WorkspaceService(session)
    workspace = await service.create_workspace(payload.name, payload.slug, current_user.id)
    await AuditService(session).record(
        actor_id=current_user.id,
        workspace_id=workspace.id,
        action="workspace.created",
        entity_type="workspace",
        entity_id=str(workspace.id),
        request_id=request_id,
    )
    return WorkspaceResponse.model_validate(workspace, from_attributes=True)


@router.get("", response_model=list[WorkspaceResponse])
async def list_workspaces(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> list[WorkspaceResponse]:
    service = WorkspaceService(session)
    workspaces = await service.list_for_user(current_user.id)
    return [WorkspaceResponse.model_validate(item, from_attributes=True) for item in workspaces]


@router.get("/{workspace_id}", response_model=WorkspaceResponse)
async def get_workspace(
    workspace_id: uuid.UUID,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> WorkspaceResponse:
    service = WorkspaceService(session)
    workspace = await service.get_workspace(workspace_id)
    return WorkspaceResponse.model_validate(workspace, from_attributes=True)


@router.patch("/{workspace_id}", response_model=WorkspaceResponse)
async def update_workspace(
    workspace_id: uuid.UUID,
    payload: WorkspaceUpdateRequest,
    session: AsyncSession = Depends(get_db_session),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.OWNER)),
) -> WorkspaceResponse:
    service = WorkspaceService(session)
    workspace = await service.get_workspace(workspace_id)
    if payload.name is not None:
        workspace.name = payload.name
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="workspace.updated",
        entity_type="workspace",
        entity_id=str(workspace_id),
        request_id=request_id,
    )
    return WorkspaceResponse.model_validate(workspace, from_attributes=True)
