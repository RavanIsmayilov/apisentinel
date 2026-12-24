from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.common.errors import NotFoundError
from apisentinel.models.maintenance import MaintenanceWindow
from apisentinel.repositories.maintenance import MaintenanceWindowRepository
from apisentinel.schemas.maintenance import (
    MaintenanceWindowCreateRequest,
    MaintenanceWindowUpdateRequest,
)


class MaintenanceService:
    def __init__(self, session: AsyncSession) -> None:
        self._windows = MaintenanceWindowRepository(session)

    async def get_in_workspace(self, workspace_id: uuid.UUID, window_id: uuid.UUID) -> MaintenanceWindow:
        window = await self._windows.get_in_workspace(workspace_id, window_id)
        if window is None:
            raise NotFoundError("maintenance window not found")
        return window

    async def list_in_workspace(
        self, workspace_id: uuid.UUID, offset: int, limit: int
    ) -> tuple[list[MaintenanceWindow], int]:
        return await self._windows.list_in_workspace(workspace_id, offset, limit)

    async def create(
        self, workspace_id: uuid.UUID, payload: MaintenanceWindowCreateRequest
    ) -> MaintenanceWindow:
        window = MaintenanceWindow(
            workspace_id=workspace_id,
            monitor_id=payload.monitor_id,
            reason=payload.reason,
            recurrence=payload.recurrence,
            enabled=payload.enabled,
            start_at=payload.start_at,
            end_at=payload.end_at,
            weekday=payload.weekday,
            start_time_utc=payload.start_time_utc,
            duration_minutes=payload.duration_minutes,
        )
        return await self._windows.add(window)

    async def update(
        self, window: MaintenanceWindow, payload: MaintenanceWindowUpdateRequest
    ) -> MaintenanceWindow:
        data = payload.model_dump(exclude_unset=True)
        for field, value in data.items():
            setattr(window, field, value)
        return window

    async def delete(self, window: MaintenanceWindow) -> None:
        await self._windows.delete(window)
