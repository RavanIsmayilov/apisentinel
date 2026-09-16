from __future__ import annotations

from dataclasses import dataclass

from apisentinel.common.enums import MonitorState


@dataclass(frozen=True)
class MonitorStateInput:
    current_state: MonitorState
    consecutive_failures: int
    consecutive_successes: int
    check_succeeded: bool
    is_slow: bool
    incident_threshold: int
    recovery_threshold: int
    in_maintenance: bool


@dataclass(frozen=True)
class MonitorStateOutcome:
    next_state: MonitorState
    consecutive_failures: int
    consecutive_successes: int
    should_open_incident: bool
    should_resolve_incident: bool
    became_degraded: bool


class MonitorStateMachine:
    def evaluate(self, data: MonitorStateInput) -> MonitorStateOutcome:
        if data.in_maintenance:
            return MonitorStateOutcome(
                next_state=MonitorState.MAINTENANCE,
                consecutive_failures=data.consecutive_failures,
                consecutive_successes=data.consecutive_successes,
                should_open_incident=False,
                should_resolve_incident=False,
                became_degraded=False,
            )

        if data.check_succeeded:
            consecutive_successes = data.consecutive_successes + 1
            consecutive_failures = 0
            should_resolve = (
                data.current_state == MonitorState.DOWN
                and consecutive_successes >= data.recovery_threshold
            )
            if data.current_state == MonitorState.DOWN and not should_resolve:
                next_state = MonitorState.DOWN
            elif data.is_slow:
                next_state = MonitorState.DEGRADED
            else:
                next_state = MonitorState.UP
            return MonitorStateOutcome(
                next_state=next_state,
                consecutive_failures=consecutive_failures,
                consecutive_successes=consecutive_successes,
                should_open_incident=False,
                should_resolve_incident=should_resolve,
                became_degraded=data.is_slow and next_state == MonitorState.DEGRADED,
            )

        consecutive_failures = data.consecutive_failures + 1
        consecutive_successes = 0
        should_open = (
            data.current_state != MonitorState.DOWN
            and consecutive_failures >= data.incident_threshold
        )
        next_state = MonitorState.DOWN if should_open or data.current_state == MonitorState.DOWN else data.current_state
        return MonitorStateOutcome(
            next_state=next_state,
            consecutive_failures=consecutive_failures,
            consecutive_successes=consecutive_successes,
            should_open_incident=should_open,
            should_resolve_incident=False,
            became_degraded=False,
        )
