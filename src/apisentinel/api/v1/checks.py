from __future__ import annotations

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, Request

from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.api.deps import (
    WorkspaceContext,
    enforce_check_rate_limit,
    get_db_session,
    get_encryption,
    get_request_id,
    require_workspace_role,
)
from apisentinel.common.enums import WorkspaceRole
from apisentinel.common.errors import ConflictError
from apisentinel.common.pagination import Page, PageParams
from apisentinel.repositories.check_result import CheckResultRepository
from apisentinel.schemas.check_result import CheckResultResponse
from apisentinel.security.encryption import EncryptionService
from apisentinel.services.audit_service import AuditService
from apisentinel.services.monitor_service import MonitorService

router = APIRouter()


@router.post("/run", response_model=CheckResultResponse, status_code=202)
async def run_manual_check(
    workspace_id: uuid.UUID,
    monitor_id: uuid.UUID,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
    encryption: EncryptionService = Depends(get_encryption),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.EDITOR)),
    _rate_limit: None = Depends(enforce_check_rate_limit),
) -> CheckResultResponse:
    monitor_service = MonitorService(session, encryption)
    monitor = await monitor_service.get_in_workspace(workspace_id, monitor_id)
    if not monitor.enabled:
        raise ConflictError("cannot run a check for a disabled monitor")

    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="monitor.manual_check_triggered",
        entity_type="monitor",
        entity_id=str(monitor_id),
        request_id=request_id,
    )
    await session.commit()

    processor = request.app.state.processor
    result = await processor.run_check(monitor_id)
    if result is None:
        raise ConflictError("monitor is not currently eligible for checks")
    return CheckResultResponse.model_validate(result, from_attributes=True)


@router.get("", response_model=Page[CheckResultResponse])
async def list_check_results(
    workspace_id: uuid.UUID,
    monitor_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    start: datetime | None = None,
    end: datetime | None = None,
    session: AsyncSession = Depends(get_db_session),
    encryption: EncryptionService = Depends(get_encryption),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> Page[CheckResultResponse]:
    monitor_service = MonitorService(session, encryption)
    await monitor_service.get_in_workspace(workspace_id, monitor_id)
    params = PageParams(page=page, page_size=page_size)
    repository = CheckResultRepository(session)
    results, total = await repository.list_for_monitor(monitor_id, params.offset, params.limit, start, end)
    return Page(
        items=[CheckResultResponse.model_validate(item, from_attributes=True) for item in results],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )
