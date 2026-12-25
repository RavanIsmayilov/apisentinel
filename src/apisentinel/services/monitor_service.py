from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.common.enums import MonitorState
from apisentinel.common.errors import ConflictError, NotFoundError
from apisentinel.models.monitor import Monitor, MonitorHeader, MonitorNotificationChannel
from apisentinel.repositories.monitor import (
    MonitorHeaderRepository,
    MonitorNotificationChannelRepository,
    MonitorRepository,
)
from apisentinel.schemas.monitor import (
    MonitorCreateRequest,
    MonitorHeaderInput,
    MonitorUpdateRequest,
)
from apisentinel.security.encryption import EncryptionService, mask_secret


class MonitorService:
    def __init__(self, session: AsyncSession, encryption: EncryptionService) -> None:
        self._session = session
        self._encryption = encryption
        self._monitors = MonitorRepository(session)
        self._headers = MonitorHeaderRepository(session)
        self._channel_links = MonitorNotificationChannelRepository(session)

    async def get_in_workspace(self, workspace_id: uuid.UUID, monitor_id: uuid.UUID) -> Monitor:
        monitor = await self._monitors.get_in_workspace(workspace_id, monitor_id)
        if monitor is None:
            raise NotFoundError("monitor not found")
        return monitor

    async def list_in_workspace(
        self, workspace_id: uuid.UUID, offset: int, limit: int, enabled: bool | None
    ) -> tuple[list[Monitor], int]:
        return await self._monitors.list_in_workspace(workspace_id, offset, limit, enabled)

    async def create_monitor(self, workspace_id: uuid.UUID, payload: MonitorCreateRequest) -> Monitor:
        await self._require_free_name(workspace_id, payload.name)
        monitor = Monitor(
            workspace_id=workspace_id,
            name=payload.name,
            description=payload.description,
            target_url=payload.target_url,
            http_method=payload.http_method,
            request_body=payload.request_body,
            interval_seconds=payload.interval_seconds,
            timeout_seconds=payload.timeout_seconds,
            retry_attempts=payload.retry_attempts,
            retry_delay_seconds=payload.retry_delay_seconds,
            expected_status_codes=payload.expected_status_codes,
            max_response_time_ms=payload.max_response_time_ms,
            body_assertion_substring=payload.body_assertion_substring,
            json_path_assertion_path=payload.json_path_assertion_path,
            json_path_assertion_value=payload.json_path_assertion_value,
            follow_redirects=payload.follow_redirects,
            enabled=payload.enabled,
            incident_confirmation_threshold=payload.incident_confirmation_threshold,
            recovery_confirmation_threshold=payload.recovery_confirmation_threshold,
            current_state=MonitorState.UNKNOWN if payload.enabled else MonitorState.PAUSED,
        )
        monitor = await self._monitors.add(monitor)
        await self._replace_headers(monitor.id, payload.headers)
        await self._replace_channels(monitor.id, payload.notification_channel_ids)
        await self._session.refresh(monitor)
        return monitor

    async def update_monitor(self, monitor: Monitor, payload: MonitorUpdateRequest) -> Monitor:
        data = payload.model_dump(exclude_unset=True)
        if data.get("name", monitor.name) != monitor.name:
            await self._require_free_name(monitor.workspace_id, data["name"])
        for field in (
            "name",
            "description",
            "target_url",
            "http_method",
            "request_body",
            "interval_seconds",
            "timeout_seconds",
            "retry_attempts",
            "retry_delay_seconds",
            "expected_status_codes",
            "max_response_time_ms",
            "body_assertion_substring",
            "json_path_assertion_path",
            "json_path_assertion_value",
            "follow_redirects",
            "incident_confirmation_threshold",
            "recovery_confirmation_threshold",
        ):
            if field in data:
                setattr(monitor, field, data[field])

        if "enabled" in data:
            monitor.enabled = data["enabled"]
            if not monitor.enabled:
                monitor.current_state = MonitorState.PAUSED
            elif monitor.current_state == MonitorState.PAUSED:
                monitor.current_state = MonitorState.UNKNOWN

        if payload.headers is not None:
            await self._replace_headers(monitor.id, payload.headers)
        if payload.notification_channel_ids is not None:
            await self._replace_channels(monitor.id, payload.notification_channel_ids)
        await self._session.flush()
        await self._session.refresh(monitor)
        return monitor

    async def _require_free_name(self, workspace_id: uuid.UUID, name: str) -> None:
        if await self._monitors.count(Monitor.workspace_id == workspace_id, Monitor.name == name):
            raise ConflictError("a monitor with this name already exists")

    async def delete_monitor(self, monitor: Monitor) -> None:
        await self._monitors.delete(monitor)

    async def _replace_headers(self, monitor_id: uuid.UUID, headers: list[MonitorHeaderInput]) -> None:
        await self._headers.delete_all_for_monitor(monitor_id)
        for header in headers:
            record = MonitorHeader(
                monitor_id=monitor_id,
                name=header.name,
                value_encrypted=self._encryption.encrypt(header.value),
                is_sensitive=header.is_sensitive,
            )
            await self._headers.add(record)

    async def _replace_channels(self, monitor_id: uuid.UUID, channel_ids: list[uuid.UUID]) -> None:
        await self._channel_links.delete_all_for_monitor(monitor_id)
        for channel_id in channel_ids:
            link = MonitorNotificationChannel(monitor_id=monitor_id, notification_channel_id=channel_id)
            await self._channel_links.add(link)

    def mask_header_value(self, header: MonitorHeader) -> str:
        plain = self._encryption.decrypt(header.value_encrypted)
        return mask_secret(plain) if header.is_sensitive else plain
