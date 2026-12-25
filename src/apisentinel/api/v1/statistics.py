from __future__ import annotations

import uuid
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.api.deps import WorkspaceContext, get_db_session, require_workspace_role
from apisentinel.common.enums import IncidentStatus, MonitorState, WorkspaceRole
from apisentinel.common.errors import NotFoundError
from apisentinel.common.time import utcnow
from apisentinel.repositories.check_result import CheckResultRepository
from apisentinel.repositories.incident import IncidentRepository
from apisentinel.repositories.monitor import MonitorRepository
from apisentinel.schemas.statistics import (
    IncidentStatisticsResponse,
    MonitorStatisticsResponse,
    TimelineResponse,
    WorkspaceSummaryResponse,
)
from apisentinel.statistics.calculator import StatisticsCalculator
from apisentinel.statistics.export import check_results_to_csv, incidents_to_csv
from apisentinel.statistics.timeline import build_timeline

router = APIRouter()

_RANGE_PRESETS = {
    "last_hour": timedelta(hours=1),
    "last_24_hours": timedelta(hours=24),
    "last_7_days": timedelta(days=7),
    "last_30_days": timedelta(days=30),
}


def _resolve_range(
    range_preset: str | None, start: datetime | None, end: datetime | None
) -> tuple[datetime, datetime]:
    now = utcnow()
    if start is not None and end is not None:
        return start, end
    delta = _RANGE_PRESETS.get(range_preset or "last_24_hours", timedelta(hours=24))
    return now - delta, now


@router.get("/monitors/{monitor_id}", response_model=MonitorStatisticsResponse)
async def monitor_statistics(
    workspace_id: uuid.UUID,
    monitor_id: uuid.UUID,
    range: str | None = None,
    start: datetime | None = None,
    end: datetime | None = None,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> MonitorStatisticsResponse:
    monitors = MonitorRepository(session)
    monitor = await monitors.get_in_workspace(workspace_id, monitor_id)
    if monitor is None:
        raise NotFoundError("monitor not found")

    range_start, range_end = _resolve_range(range, start, end)
    check_results = CheckResultRepository(session)
    results = await check_results.list_in_range(monitor_id, range_start, range_end)

    incidents_repo = IncidentRepository(session)
    incidents, _ = await incidents_repo.list_in_workspace(
        workspace_id, 0, 10_000, None, monitor_id, range_start, range_end
    )

    calculator = StatisticsCalculator()
    return calculator.calculate_monitor_statistics(
        monitor_id, monitor.current_state, range_start, range_end, results, incidents
    )


@router.get("/timeline", response_model=TimelineResponse)
async def workspace_timeline(
    workspace_id: uuid.UUID,
    range: str | None = None,
    start: datetime | None = None,
    end: datetime | None = None,
    monitor_id: uuid.UUID | None = None,
    buckets: int = Query(default=96, ge=1, le=200),
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> TimelineResponse:
    range_start, range_end = _resolve_range(range, start, end)
    monitors, _ = await MonitorRepository(session).list_in_workspace(workspace_id, 0, 10_000)
    monitor_ids = [item.id for item in monitors if monitor_id in (None, item.id)]
    return await build_timeline(
        CheckResultRepository(session), monitor_ids, range_start, range_end, buckets
    )


@router.get("/summary", response_model=WorkspaceSummaryResponse)
async def workspace_summary(
    workspace_id: uuid.UUID,
    range: str | None = None,
    start: datetime | None = None,
    end: datetime | None = None,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> WorkspaceSummaryResponse:
    range_start, range_end = _resolve_range(range, start, end)
    monitors_repo = MonitorRepository(session)
    monitors, total_monitors = await monitors_repo.list_in_workspace(workspace_id, 0, 10_000)

    monitors_up = sum(1 for m in monitors if m.current_state == MonitorState.UP)
    monitors_down = sum(1 for m in monitors if m.current_state == MonitorState.DOWN)
    monitors_degraded = sum(1 for m in monitors if m.current_state == MonitorState.DEGRADED)

    incidents_repo = IncidentRepository(session)
    open_incidents, open_count = await incidents_repo.list_in_workspace(
        workspace_id, 0, 1, IncidentStatus.OPEN
    )

    calculator = StatisticsCalculator()
    check_results_repo = CheckResultRepository(session)
    uptimes: list[float] = []
    for monitor in monitors:
        results = await check_results_repo.list_in_range(monitor.id, range_start, range_end)
        stats = calculator.calculate_monitor_statistics(
            monitor.id, monitor.current_state, range_start, range_end, results, []
        )
        uptimes.append(stats.uptime_percentage)

    average_uptime = sum(uptimes) / len(uptimes) if uptimes else 100.0

    return WorkspaceSummaryResponse(
        workspace_id=workspace_id,
        range_start=range_start,
        range_end=range_end,
        total_monitors=total_monitors,
        monitors_up=monitors_up,
        monitors_down=monitors_down,
        monitors_degraded=monitors_degraded,
        open_incidents=open_count,
        average_uptime_percentage=round(average_uptime, 4),
    )


@router.get("/incidents", response_model=IncidentStatisticsResponse)
async def incident_statistics(
    workspace_id: uuid.UUID,
    range: str | None = None,
    start: datetime | None = None,
    end: datetime | None = None,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> IncidentStatisticsResponse:
    range_start, range_end = _resolve_range(range, start, end)
    incidents_repo = IncidentRepository(session)
    incidents, total = await incidents_repo.list_in_workspace(
        workspace_id, 0, 10_000, None, None, range_start, range_end
    )
    calculator = StatisticsCalculator()
    by_severity, mtta, mttr = calculator.incident_statistics(incidents)
    return IncidentStatisticsResponse(
        workspace_id=workspace_id,
        range_start=range_start,
        range_end=range_end,
        total_incidents=total,
        by_severity=by_severity,
        mean_time_to_acknowledge_seconds=mtta,
        mean_time_to_recovery_seconds=mttr,
    )


@router.get("/monitors/{monitor_id}/export/check-results.csv", response_class=PlainTextResponse)
async def export_check_results_csv(
    workspace_id: uuid.UUID,
    monitor_id: uuid.UUID,
    start: datetime | None = None,
    end: datetime | None = None,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> str:
    range_start, range_end = _resolve_range(None, start, end)
    check_results_repo = CheckResultRepository(session)
    results = await check_results_repo.list_in_range(monitor_id, range_start, range_end)
    return check_results_to_csv(results)


@router.get("/export/incidents.csv", response_class=PlainTextResponse)
async def export_incidents_csv(
    workspace_id: uuid.UUID,
    start: datetime | None = None,
    end: datetime | None = None,
    session: AsyncSession = Depends(get_db_session),
    ctx: WorkspaceContext = Depends(require_workspace_role(WorkspaceRole.VIEWER)),
) -> str:
    range_start, range_end = _resolve_range(None, start, end)
    incidents_repo = IncidentRepository(session)
    incidents, _ = await incidents_repo.list_in_workspace(
        workspace_id, 0, 10_000, None, None, range_start, range_end
    )
    return incidents_to_csv(incidents)
