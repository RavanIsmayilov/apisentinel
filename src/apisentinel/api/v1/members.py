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
from apisentinel.auth.dependencies import require_minimum_role
from apisentinel.common.enums import WorkspaceRole
from apisentinel.schemas.workspace import (
    MemberInviteRequest,
    MemberResponse,
    MemberRoleUpdateRequest,
)
from apisentinel.services.audit_service import AuditService
from apisentinel.services.workspace_service import WorkspaceService

router = APIRouter()


def _to_response(member) -> MemberResponse:
    return MemberResponse(
        id=member.id,
        user_id=member.user_id,
        email=member.user.email,
        full_name=member.user.full_name,
        role=member.role,
        created_at=member.created_at,
    )


@router.get("", response_model=list[MemberResponse])
async def list_members(
    workspace_id: uuid.UUID,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> list[MemberResponse]:
    service = WorkspaceService(session)
    members = await service.list_members(workspace_id)
    return [_to_response(member) for member in members]


@router.post("", response_model=MemberResponse, status_code=201)
async def invite_member(
    workspace_id: uuid.UUID,
    payload: MemberInviteRequest,
    session: AsyncSession = Depends(get_db_session),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.ADMIN)),
) -> MemberResponse:
    service = WorkspaceService(session)
    require_minimum_role(ctx.membership.role, payload.role)
    member = await service.invite_member(workspace_id, payload.email, payload.role)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="member.invited",
        entity_type="workspace_member",
        entity_id=str(member.id),
        request_id=request_id,
        metadata={"role": payload.role.value},
    )
    return _to_response(member)


@router.patch("/{member_id}", response_model=MemberResponse)
async def update_member_role(
    workspace_id: uuid.UUID,
    member_id: uuid.UUID,
    payload: MemberRoleUpdateRequest,
    session: AsyncSession = Depends(get_db_session),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.OWNER)),
) -> MemberResponse:
    service = WorkspaceService(session)
    member = await service.update_member_role(workspace_id, member_id, payload.role)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="member.role_updated",
        entity_type="workspace_member",
        entity_id=str(member_id),
        request_id=request_id,
        metadata={"role": payload.role.value},
    )
    return _to_response(member)


@router.delete("/{member_id}", status_code=204, response_model=None)
async def remove_member(
    workspace_id: uuid.UUID,
    member_id: uuid.UUID,
    session: AsyncSession = Depends(get_db_session),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.OWNER)),
) -> None:
    service = WorkspaceService(session)
    await service.remove_member(workspace_id, member_id)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="member.removed",
        entity_type="workspace_member",
        entity_id=str(member_id),
        request_id=request_id,
    )
