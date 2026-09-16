from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from apisentinel.common.enums import IncidentEventType, IncidentSeverity, IncidentStatus


class IncidentEventResponse(BaseModel):
    id: uuid.UUID
    event_type: IncidentEventType
    message: str | None
    metadata: dict
    created_at: datetime


class IncidentResponse(BaseModel):
    id: uuid.UUID
    workspace_id: uuid.UUID
    monitor_id: uuid.UUID
    severity: IncidentSeverity
    status: IncidentStatus
    opened_at: datetime
    acknowledged_at: datetime | None
    resolved_at: datetime | None
    acknowledged_by_id: uuid.UUID | None
    resolution_summary: str | None
    duration_seconds: int | None
    events: list[IncidentEventResponse]


class IncidentAcknowledgeRequest(BaseModel):
    note: str | None = Field(default=None, max_length=2000)


class IncidentResolveRequest(BaseModel):
    resolution_summary: str = Field(min_length=1, max_length=2000)
