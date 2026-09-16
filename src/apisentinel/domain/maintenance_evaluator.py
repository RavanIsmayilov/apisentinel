from __future__ import annotations

from datetime import datetime, timedelta

from apisentinel.common.enums import MaintenanceRecurrence
from apisentinel.models.maintenance import MaintenanceWindow


class MaintenanceEvaluator:
    def is_active(self, windows: list[MaintenanceWindow], at: datetime) -> bool:
        for window in windows:
            if not window.enabled:
                continue
            if window.recurrence == MaintenanceRecurrence.ONE_TIME:
                if window.start_at is not None and window.end_at is not None:
                    if window.start_at <= at <= window.end_at:
                        return True
            else:
                if self._weekly_window_covers(window, at):
                    return True
        return False

    def _weekly_window_covers(self, window: MaintenanceWindow, at: datetime) -> bool:
        if window.weekday is None or window.start_time_utc is None or window.duration_minutes is None:
            return False
        days_since_occurrence = (at.weekday() - window.weekday) % 7
        occurrence_date = at - timedelta(days=days_since_occurrence)
        start = occurrence_date.replace(
            hour=window.start_time_utc.hour,
            minute=window.start_time_utc.minute,
            second=window.start_time_utc.second,
            microsecond=0,
        )
        end = start + timedelta(minutes=window.duration_minutes)
        return start <= at <= end
