from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from apisentinel.common.enums import HttpMethod, MonitorState


class MonitorHeaderInput(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    value: str = Field(min_length=1, max_length=4096)
    is_sensitive: bool = False


class MonitorHeaderResponse(BaseModel):
    id: uuid.UUID
    name: str
    value: str
    is_sensitive: bool


class MonitorCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=1000)
    target_url: str = Field(min_length=1, max_length=2048)
    http_method: HttpMethod = HttpMethod.GET
    headers: list[MonitorHeaderInput] = Field(default_factory=list)
    request_body: str | None = Field(default=None, max_length=65536)
    interval_seconds: int = Field(default=60, ge=30, le=86400)
    timeout_seconds: int = Field(default=10, ge=1, le=120)
    retry_attempts: int = Field(default=0, ge=0, le=5)
    retry_delay_seconds: int = Field(default=5, ge=1, le=300)
    expected_status_codes: list[int] = Field(default_factory=lambda: [200])
    max_response_time_ms: int = Field(default=2000, ge=1)
    body_assertion_substring: str | None = Field(default=None, max_length=1000)
    json_path_assertion_path: str | None = Field(default=None, max_length=500)
    json_path_assertion_value: str | None = Field(default=None, max_length=1000)
    follow_redirects: bool = False
    enabled: bool = True
    incident_confirmation_threshold: int = Field(default=2, ge=1, le=20)
    recovery_confirmation_threshold: int = Field(default=2, ge=1, le=20)
    notification_channel_ids: list[uuid.UUID] = Field(default_factory=list)

    @field_validator("expected_status_codes")
    @classmethod
    def validate_status_codes(cls, value: list[int]) -> list[int]:
        if not value:
            raise ValueError("expected_status_codes must not be empty")
        for code in value:
            if code < 100 or code > 599:
                raise ValueError("expected_status_codes must be valid HTTP status codes")
        return value


class MonitorUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=1000)
    target_url: str | None = Field(default=None, min_length=1, max_length=2048)
    http_method: HttpMethod | None = None
    headers: list[MonitorHeaderInput] | None = None
    request_body: str | None = None
    interval_seconds: int | None = Field(default=None, ge=30, le=86400)
    timeout_seconds: int | None = Field(default=None, ge=1, le=120)
    retry_attempts: int | None = Field(default=None, ge=0, le=5)
    retry_delay_seconds: int | None = Field(default=None, ge=1, le=300)
    expected_status_codes: list[int] | None = None
    max_response_time_ms: int | None = Field(default=None, ge=1)
    body_assertion_substring: str | None = None
    json_path_assertion_path: str | None = None
    json_path_assertion_value: str | None = None
    follow_redirects: bool | None = None
    enabled: bool | None = None
    incident_confirmation_threshold: int | None = Field(default=None, ge=1, le=20)
    recovery_confirmation_threshold: int | None = Field(default=None, ge=1, le=20)
    notification_channel_ids: list[uuid.UUID] | None = None


class MonitorResponse(BaseModel):
    id: uuid.UUID
    workspace_id: uuid.UUID
    name: str
    description: str | None
    target_url: str
    http_method: HttpMethod
    headers: list[MonitorHeaderResponse]
    interval_seconds: int
    timeout_seconds: int
    retry_attempts: int
    retry_delay_seconds: int
    expected_status_codes: list[int]
    max_response_time_ms: int
    body_assertion_substring: str | None
    json_path_assertion_path: str | None
    json_path_assertion_value: str | None
    follow_redirects: bool
    enabled: bool
    incident_confirmation_threshold: int
    recovery_confirmation_threshold: int
    current_state: MonitorState
    notification_channel_ids: list[uuid.UUID]
    created_at: datetime
    updated_at: datetime
