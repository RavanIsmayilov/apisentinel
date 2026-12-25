import uuid
from types import SimpleNamespace

from apisentinel.statistics.timeline import arrange_timelines

MONITOR_ID = uuid.uuid4()


def row(bucket, checks, **counts):
    values = {"failed": 0, "slow": 0, "maintenance": 0, "average_ms": None, **counts}
    return SimpleNamespace(monitor_id=MONITOR_ID, bucket=bucket, checks=checks, **values)


def test_empty_periods_stay_in_place():
    [timeline] = arrange_timelines([MONITOR_ID], [row(2, 4, average_ms=120)], [], 4)
    assert [bucket.checks for bucket in timeline.buckets] == [0, 0, 4, 0]
    assert timeline.buckets[2].average_ms == 120
    assert timeline.uptime_percentage == 100


def test_uptime_ignores_maintenance():
    rows = [row(0, 10, failed=1), row(1, 10, maintenance=10)]
    [timeline] = arrange_timelines([MONITOR_ID], rows, [], 2)
    assert timeline.uptime_percentage == 90


def test_monitor_without_checks_has_no_uptime():
    [timeline] = arrange_timelines([MONITOR_ID], [], [], 3)
    assert timeline.uptime_percentage is None
    assert timeline.latest is None
