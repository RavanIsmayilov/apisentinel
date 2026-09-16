from __future__ import annotations

import uuid
from datetime import datetime, time

from pydantic import BaseModel, Field, model_validator

from apisentinel.common.enums import MaintenanceRecurrence


class MaintenanceWindowCreateRequest(BaseModel):
    monitor_id: uuid.UUID | None = None
    reason: str | None = Field(default=None, max_length=1000)
    recurrence: MaintenanceRecurrence
    enabled: bool = True
    start_at: datetime | None = None
    end_at: datetime | None = None
    weekday: int | None = Field(default=None, ge=0, le=6)
    start_time_utc: time | None = None
    duration_minutes: int | None = Field(default=None, ge=1, le=1440)

    @model_validator(mode="after")
    def validate_recurrence_fields(self) -> "MaintenanceWindowCreateRequest":
        if self.recurrence == MaintenanceRecurrence.ONE_TIME:
            if self.start_at is None or self.end_at is None:
                raise ValueError("one_time windows require start_at and end_at")
            if self.end_at <= self.start_at:
                raise ValueError("end_at must be after start_at")
        else:
            if self.weekday is None or self.start_time_utc is None or self.duration_minutes is None:
                raise ValueError("weekly windows require weekday, start_time_utc, duration_minutes")
        return self


class MaintenanceWindowUpdateRequest(BaseModel):
    reason: str | None = None
    enabled: bool | None = None
    start_at: datetime | None = None
    end_at: datetime | None = None
    weekday: int | None = Field(default=None, ge=0, le=6)
    start_time_utc: time | None = None
    duration_minutes: int | None = Field(default=None, ge=1, le=1440)


class MaintenanceWindowResponse(BaseModel):
    id: uuid.UUID
    workspace_id: uuid.UUID
    monitor_id: uuid.UUID | None
    reason: str | None
    recurrence: MaintenanceRecurrence
    enabled: bool
    start_at: datetime | None
    end_at: datetime | None
    weekday: int | None
    start_time_utc: time | None
    duration_minutes: int | None
    created_at: datetime
