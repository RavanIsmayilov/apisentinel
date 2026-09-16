from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.api.deps import WorkspaceContext, get_db_session, require_workspace_role
from apisentinel.common.enums import WorkspaceRole
from apisentinel.common.pagination import Page, PageParams
from apisentinel.repositories.audit import AuditLogRepository
from apisentinel.schemas.audit import AuditLogResponse

router = APIRouter()


@router.get("", response_model=Page[AuditLogResponse])
async def list_audit_logs(
    workspace_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.ADMIN)),
) -> Page[AuditLogResponse]:
    repository = AuditLogRepository(session)
    params = PageParams(page=page, page_size=page_size)
    entries, total = await repository.list_in_workspace(workspace_id, params.offset, params.limit)
    return Page(
        items=[
            AuditLogResponse(
                id=entry.id,
                actor_id=entry.actor_id,
                workspace_id=entry.workspace_id,
                action=entry.action,
                entity_type=entry.entity_type,
                entity_id=entry.entity_id,
                created_at=entry.created_at,
                request_id=entry.request_id,
                metadata=entry.metadata_json,
            )
            for entry in entries
        ],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )
