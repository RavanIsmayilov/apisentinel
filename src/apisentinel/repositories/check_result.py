from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Integer, Row, and_, cast, func, select

from apisentinel.common.enums import FailureCategory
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

    async def bucket_by_monitor(
        self, monitor_ids: list[uuid.UUID], start: datetime, end: datetime, bucket_seconds: float
    ) -> list[Row]:
        elapsed = func.extract("epoch", CheckResult.started_at - start)
        bucket = cast(func.floor(elapsed / bucket_seconds), Integer).label("bucket")
        counted = CheckResult.during_maintenance.is_(False)
        stmt = (
            select(
                CheckResult.monitor_id,
                bucket,
                func.count().label("checks"),
                func.count().filter(and_(counted, CheckResult.success.is_(False))).label("failed"),
                func.count()
                .filter(
                    and_(
                        counted,
                        CheckResult.success.is_(True),
                        CheckResult.failure_category == FailureCategory.RESPONSE_TOO_SLOW,
                    )
                )
                .label("slow"),
                func.count().filter(CheckResult.during_maintenance).label("maintenance"),
                func.avg(CheckResult.duration_ms)
                .filter(CheckResult.success.is_(True))
                .label("average_ms"),
            )
            .where(
                CheckResult.monitor_id.in_(monitor_ids),
                CheckResult.started_at >= start,
                CheckResult.started_at < end,
            )
            .group_by(CheckResult.monitor_id, bucket)
        )
        return list((await self.session.execute(stmt)).all())

    async def latest_by_monitor(self, monitor_ids: list[uuid.UUID]) -> list[CheckResult]:
        stmt = (
            select(CheckResult)
            .where(CheckResult.monitor_id.in_(monitor_ids))
            .distinct(CheckResult.monitor_id)
            .order_by(CheckResult.monitor_id, CheckResult.started_at.desc())
        )
        return list((await self.session.execute(stmt)).scalars().all())
