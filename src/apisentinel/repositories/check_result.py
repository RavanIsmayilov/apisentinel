from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import select

from apisentinel.models.check_result import CheckResult
from apisentinel.repositories.base import BaseRepository


class CheckResultRepository(BaseRepository[CheckResult]):
    model = CheckResult

    async def list_for_monitor(
        self,
        monitor_id: uuid.UUID,
        offset: int,
        limit: int,
        start: datetime | None = None,
        end: datetime | None = None,
    ) -> tuple[list[CheckResult], int]:
        filters = [CheckResult.monitor_id == monitor_id]
        if start is not None:
            filters.append(CheckResult.started_at >= start)
        if end is not None:
            filters.append(CheckResult.started_at <= end)
        total = await self.count(*filters)
        stmt = (
            select(CheckResult)
            .where(*filters)
            .order_by(CheckResult.started_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all()), total

    async def list_in_range(
        self, monitor_id: uuid.UUID, start: datetime, end: datetime
    ) -> list[CheckResult]:
        stmt = (
            select(CheckResult)
            .where(
                CheckResult.monitor_id == monitor_id,
                CheckResult.started_at >= start,
                CheckResult.started_at <= end,
            )
            .order_by(CheckResult.started_at.asc())
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
