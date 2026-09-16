from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from apisentinel.common.enums import IncidentStatus
from apisentinel.models.incident import Incident, IncidentEvent
from apisentinel.repositories.base import BaseRepository


class IncidentRepository(BaseRepository[Incident]):
    model = Incident

    async def get_in_workspace(
        self, workspace_id: uuid.UUID, incident_id: uuid.UUID
    ) -> Incident | None:
        stmt = (
            select(Incident)
            .where(Incident.id == incident_id, Incident.workspace_id == workspace_id)
            .options(selectinload(Incident.events))
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_active_for_monitor(self, monitor_id: uuid.UUID) -> Incident | None:
        stmt = (
            select(Incident)
            .where(Incident.monitor_id == monitor_id, Incident.status != IncidentStatus.RESOLVED)
            .options(selectinload(Incident.events))
            .order_by(Incident.opened_at.desc())
        )
        result = await self.session.execute(stmt)
        return result.scalars().first()

    async def get_latest_for_monitor(self, monitor_id: uuid.UUID) -> Incident | None:
        stmt = (
            select(Incident)
            .where(Incident.monitor_id == monitor_id)
            .options(selectinload(Incident.events))
            .order_by(Incident.opened_at.desc())
        )
        result = await self.session.execute(stmt)
        return result.scalars().first()

    async def list_in_workspace(
        self,
        workspace_id: uuid.UUID,
        offset: int,
        limit: int,
        status: IncidentStatus | None = None,
        monitor_id: uuid.UUID | None = None,
        start: datetime | None = None,
        end: datetime | None = None,
    ) -> tuple[list[Incident], int]:
        filters = [Incident.workspace_id == workspace_id]
        if status is not None:
            filters.append(Incident.status == status)
        if monitor_id is not None:
            filters.append(Incident.monitor_id == monitor_id)
        if start is not None:
            filters.append(Incident.opened_at >= start)
        if end is not None:
            filters.append(Incident.opened_at <= end)
        total = await self.count(*filters)
        stmt = (
            select(Incident)
            .where(*filters)
            .options(selectinload(Incident.events))
            .order_by(Incident.opened_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all()), total


class IncidentEventRepository(BaseRepository[IncidentEvent]):
    model = IncidentEvent
