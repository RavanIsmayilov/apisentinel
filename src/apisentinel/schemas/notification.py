from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from apisentinel.common.enums import NotificationDeliveryStatus, NotificationEvent


class NotificationChannelCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    webhook_url: str = Field(min_length=1, max_length=2048)
    secret: str = Field(min_length=8, max_length=512)
    enabled: bool = True


class NotificationChannelUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    webhook_url: str | None = Field(default=None, min_length=1, max_length=2048)
    secret: str | None = Field(default=None, min_length=8, max_length=512)
    enabled: bool | None = None


class NotificationChannelResponse(BaseModel):
    id: uuid.UUID
    workspace_id: uuid.UUID
    name: str
    webhook_url: str
    secret_masked: str
    enabled: bool
    created_at: datetime


class NotificationDeliveryResponse(BaseModel):
    id: uuid.UUID
    channel_id: uuid.UUID
    event_type: NotificationEvent
    status: NotificationDeliveryStatus
    attempt_count: int
    last_attempted_at: datetime | None
    last_response_status: int | None
    last_error: str | None
    idempotency_key: str
