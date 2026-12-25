from __future__ import annotations

import uuid
from collections import defaultdict
from collections.abc import Iterable, Sequence
from datetime import datetime

from sqlalchemy import Row

from apisentinel.models.check_result import CheckResult
from apisentinel.repositories.check_result import CheckResultRepository
from apisentinel.schemas.statistics import (
    LatestCheck,
    MonitorTimeline,
    TimelineBucket,
    TimelineResponse,
)


async def build_timeline(
    repository: CheckResultRepository,
    monitor_ids: Sequence[uuid.UUID],
    start: datetime,
    end: datetime,
    bucket_count: int,
) -> TimelineResponse:
    bucket_seconds = (end - start).total_seconds() / bucket_count
    ids = list(monitor_ids)
    rows = await repository.bucket_by_monitor(ids, start, end, bucket_seconds)
    latest = await repository.latest_by_monitor(ids)
    return TimelineResponse(
        range_start=start,
        range_end=end,
        bucket_seconds=bucket_seconds,
        monitors=arrange_timelines(ids, rows, latest, bucket_count),
    )


def arrange_timelines(
    monitor_ids: Sequence[uuid.UUID],
    rows: Iterable[Row],
    latest: Iterable[CheckResult],
    bucket_count: int,
) -> list[MonitorTimeline]:
    buckets: dict[uuid.UUID, dict[int, TimelineBucket]] = defaultdict(dict)
    for row in rows:
        index = min(row.bucket, bucket_count - 1)
        buckets[row.monitor_id][index] = TimelineBucket.model_validate(row, from_attributes=True)
    latest_by_id = {
        check.monitor_id: LatestCheck.model_validate(check, from_attributes=True)
        for check in latest
    }
    return [
        MonitorTimeline(
            monitor_id=monitor_id,
            uptime_percentage=uptime_of(buckets[monitor_id].values()),
            latest=latest_by_id.get(monitor_id),
            buckets=[
                buckets[monitor_id].get(index, TimelineBucket()) for index in range(bucket_count)
            ],
        )
        for monitor_id in monitor_ids
    ]


def uptime_of(buckets: Iterable[TimelineBucket]) -> float | None:
    filled = list(buckets)
    counted = sum(bucket.checks - bucket.maintenance for bucket in filled)
    if not counted:
        return None
    failed = sum(bucket.failed for bucket in filled)
    return round((counted - failed) / counted * 100, 4)
