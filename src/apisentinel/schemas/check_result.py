from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel

from apisentinel.common.enums import FailureCategory


class CheckResultResponse(BaseModel):
    id: uuid.UUID
    monitor_id: uuid.UUID
    incident_id: uuid.UUID | None
    started_at: datetime
    completed_at: datetime
    duration_ms: int
    http_status_code: int | None
    success: bool
    failure_category: FailureCategory | None
    failure_message: str | None
    retry_count: int
    response_size_bytes: int | None
    assertion_results: dict
    during_maintenance: bool
