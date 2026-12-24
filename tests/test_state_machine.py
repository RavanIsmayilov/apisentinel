import pytest

from apisentinel.common.enums import MonitorState
from apisentinel.domain.state_machine import MonitorStateInput, MonitorStateMachine


def evaluate(state, *, ok, failures=0, successes=0, slow=False, maintenance=False):
    return MonitorStateMachine().evaluate(
        MonitorStateInput(
            current_state=state,
            consecutive_failures=failures,
            consecutive_successes=successes,
            check_succeeded=ok,
            is_slow=slow,
            incident_threshold=2,
            recovery_threshold=2,
            in_maintenance=maintenance,
        )
    )


@pytest.mark.parametrize(
    ("before", "kwargs", "after", "opens", "resolves"),
    [
        (MonitorState.UP, {"ok": False}, MonitorState.UP, False, False),
        (MonitorState.UP, {"ok": False, "failures": 1}, MonitorState.DOWN, True, False),
        (MonitorState.DOWN, {"ok": False, "failures": 2}, MonitorState.DOWN, False, False),
        (MonitorState.DOWN, {"ok": True}, MonitorState.DOWN, False, False),
        (MonitorState.DOWN, {"ok": True, "successes": 1}, MonitorState.UP, False, True),
        (MonitorState.UP, {"ok": True, "slow": True}, MonitorState.DEGRADED, False, False),
        (
            MonitorState.UP,
            {"ok": False, "failures": 5, "maintenance": True},
            MonitorState.MAINTENANCE,
            False,
            False,
        ),
    ],
)
def test_transitions(before, kwargs, after, opens, resolves):
    outcome = evaluate(before, **kwargs)
    assert outcome.next_state == after
    assert outcome.should_open_incident is opens
    assert outcome.should_resolve_incident is resolves
