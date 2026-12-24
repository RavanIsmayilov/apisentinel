from __future__ import annotations

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.api.deps import (
    WorkspaceContext,
    get_db_session,
    get_request_id,
    require_workspace_role,
)
from apisentinel.common.enums import IncidentStatus, WorkspaceRole
from apisentinel.common.pagination import Page, PageParams
from apisentinel.incidents.manager import IncidentManager
from apisentinel.models.incident import Incident
from apisentinel.repositories.incident import IncidentRepository
from apisentinel.schemas.incident import (
    IncidentAcknowledgeRequest,
    IncidentEventResponse,
    IncidentResolveRequest,
    IncidentResponse,
)
from apisentinel.services.audit_service import AuditService

router = APIRouter()


def _to_response(incident: Incident) -> IncidentResponse:
    duration_seconds = None
    if incident.resolved_at is not None:
        duration_seconds = int((incident.resolved_at - incident.opened_at).total_seconds())
    return IncidentResponse(
        id=incident.id,
        workspace_id=incident.workspace_id,
        monitor_id=incident.monitor_id,
        severity=incident.severity,
        status=incident.status,
        opened_at=incident.opened_at,
        acknowledged_at=incident.acknowledged_at,
        resolved_at=incident.resolved_at,
        acknowledged_by_id=incident.acknowledged_by_id,
        resolution_summary=incident.resolution_summary,
        duration_seconds=duration_seconds,
        events=[
            IncidentEventResponse(
                id=event.id,
                event_type=event.event_type,
                message=event.message,
                metadata=event.metadata_json,
                created_at=event.created_at,
            )
            for event in incident.events
        ],
    )


@router.get("", response_model=Page[IncidentResponse])
async def list_incidents(
    workspace_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    status: IncidentStatus | None = None,
    monitor_id: uuid.UUID | None = None,
    start: datetime | None = None,
    end: datetime | None = None,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> Page[IncidentResponse]:
    repository = IncidentRepository(session)
    params = PageParams(page=page, page_size=page_size)
    incidents, total = await repository.list_in_workspace(
        workspace_id, params.offset, params.limit, status, monitor_id, start, end
    )
    return Page(
        items=[_to_response(incident) for incident in incidents],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get("/{incident_id}", response_model=IncidentResponse)
async def get_incident(
    workspace_id: uuid.UUID,
    incident_id: uuid.UUID,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> IncidentResponse:
    manager = IncidentManager(session)
    incident = await manager.get_in_workspace(workspace_id, incident_id)
    return _to_response(incident)


@router.post("/{incident_id}/acknowledge", response_model=IncidentResponse)
async def acknowledge_incident(
    workspace_id: uuid.UUID,
    incident_id: uuid.UUID,
    payload: IncidentAcknowledgeRequest,
    session: AsyncSession = Depends(get_db_session),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.EDITOR)),
) -> IncidentResponse:
    manager = IncidentManager(session)
    incident = await manager.get_in_workspace(workspace_id, incident_id)
    incident = await manager.acknowledge(incident, ctx.user.id, payload.note)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="incident.acknowledged",
        entity_type="incident",
        entity_id=str(incident_id),
        request_id=request_id,
    )
    return _to_response(incident)


@router.post("/{incident_id}/resolve", response_model=IncidentResponse)
async def resolve_incident(
    workspace_id: uuid.UUID,
    incident_id: uuid.UUID,
    payload: IncidentResolveRequest,
    session: AsyncSession = Depends(get_db_session),
    request_id: str | None = Depends(get_request_id),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.EDITOR)),
) -> IncidentResponse:
    manager = IncidentManager(session)
    incident = await manager.get_in_workspace(workspace_id, incident_id)
    incident = await manager.resolve_manually(incident, payload.resolution_summary)
    await AuditService(session).record(
        actor_id=ctx.user.id,
        workspace_id=workspace_id,
        action="incident.resolved",
        entity_type="incident",
        entity_id=str(incident_id),
        request_id=request_id,
    )
    return _to_response(incident)
