from __future__ import annotations

import uuid

from sqlalchemy import or_, select

from apisentinel.models.maintenance import MaintenanceWindow
from apisentinel.repositories.base import BaseRepository


class MaintenanceWindowRepository(BaseRepository[MaintenanceWindow]):
    model = MaintenanceWindow

    async def get_in_workspace(
        self, workspace_id: uuid.UUID, window_id: uuid.UUID
    ) -> MaintenanceWindow | None:
        stmt = select(MaintenanceWindow).where(
            MaintenanceWindow.id == window_id, MaintenanceWindow.workspace_id == workspace_id
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_in_workspace(
        self, workspace_id: uuid.UUID, offset: int, limit: int
    ) -> tuple[list[MaintenanceWindow], int]:
        filters = [MaintenanceWindow.workspace_id == workspace_id]
        total = await self.count(*filters)
        stmt = (
            select(MaintenanceWindow)
            .where(*filters)
            .order_by(MaintenanceWindow.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all()), total

    async def list_active_candidates(self, monitor_id: uuid.UUID, workspace_id: uuid.UUID) -> list[MaintenanceWindow]:
        stmt = select(MaintenanceWindow).where(
            MaintenanceWindow.enabled.is_(True),
            MaintenanceWindow.workspace_id == workspace_id,
            or_(
                MaintenanceWindow.monitor_id.is_(None),
                MaintenanceWindow.monitor_id == monitor_id,
            ),
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
