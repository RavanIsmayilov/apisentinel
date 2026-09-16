from __future__ import annotations

import uuid

from sqlalchemy import delete, select
from sqlalchemy.orm import selectinload

from apisentinel.common.enums import MonitorState
from apisentinel.models.monitor import Monitor, MonitorHeader, MonitorNotificationChannel
from apisentinel.repositories.base import BaseRepository


class MonitorRepository(BaseRepository[Monitor]):
    model = Monitor

    async def get_in_workspace(self, workspace_id: uuid.UUID, monitor_id: uuid.UUID) -> Monitor | None:
        stmt = (
            select(Monitor)
            .where(Monitor.id == monitor_id, Monitor.workspace_id == workspace_id)
            .options(selectinload(Monitor.headers), selectinload(Monitor.notification_channels))
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_in_workspace(
        self, workspace_id: uuid.UUID, offset: int, limit: int, enabled: bool | None = None
    ) -> tuple[list[Monitor], int]:
        filters = [Monitor.workspace_id == workspace_id]
        if enabled is not None:
            filters.append(Monitor.enabled == enabled)
        total = await self.count(*filters)
        stmt = (
            select(Monitor)
            .where(*filters)
            .options(selectinload(Monitor.headers), selectinload(Monitor.notification_channels))
            .order_by(Monitor.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all()), total

    async def list_all_enabled(self) -> list[Monitor]:
        stmt = select(Monitor).where(
            Monitor.enabled.is_(True), Monitor.current_state != MonitorState.PAUSED
        ).options(selectinload(Monitor.headers))
        result = await self.session.execute(stmt)
        return list(result.scalars().all())


class MonitorHeaderRepository(BaseRepository[MonitorHeader]):
    model = MonitorHeader

    async def delete_all_for_monitor(self, monitor_id: uuid.UUID) -> None:
        await self.session.execute(delete(MonitorHeader).where(MonitorHeader.monitor_id == monitor_id))
        await self.session.flush()


class MonitorNotificationChannelRepository(BaseRepository[MonitorNotificationChannel]):
    model = MonitorNotificationChannel

    async def delete_all_for_monitor(self, monitor_id: uuid.UUID) -> None:
        await self.session.execute(
            delete(MonitorNotificationChannel).where(MonitorNotificationChannel.monitor_id == monitor_id)
        )
        await self.session.flush()
