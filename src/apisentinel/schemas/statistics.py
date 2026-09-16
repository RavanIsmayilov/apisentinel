from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel

from apisentinel.common.enums import MonitorState


class LatencyPercentiles(BaseModel):
    p50_ms: float | None
    p95_ms: float | None
    p99_ms: float | None


class MonitorStatisticsResponse(BaseModel):
    monitor_id: uuid.UUID
    range_start: datetime
    range_end: datetime
    current_state: MonitorState
    uptime_percentage: float
    average_response_time_ms: float | None
    min_response_time_ms: float | None
    max_response_time_ms: float | None
    percentiles: LatencyPercentiles
    successful_checks: int
    failed_checks: int
    incident_count: int
    mean_time_to_acknowledge_seconds: float | None
    mean_time_to_recovery_seconds: float | None
    failure_category_distribution: dict[str, int]


class AvailabilityPoint(BaseModel):
    timestamp: datetime
    state: MonitorState
    success: bool


class WorkspaceSummaryResponse(BaseModel):
    workspace_id: uuid.UUID
    range_start: datetime
    range_end: datetime
    total_monitors: int
    monitors_up: int
    monitors_down: int
    monitors_degraded: int
    open_incidents: int
    average_uptime_percentage: float


class IncidentStatisticsResponse(BaseModel):
    workspace_id: uuid.UUID
    range_start: datetime
    range_end: datetime
    total_incidents: int
    by_severity: dict[str, int]
    mean_time_to_acknowledge_seconds: float | None
    mean_time_to_recovery_seconds: float | None
