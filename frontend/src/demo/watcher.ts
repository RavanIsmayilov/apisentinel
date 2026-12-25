import type { AlertEvent } from '@/features/alerts/types'
import type { Incident, IncidentEventType } from '@/features/incidents/types'
import type { MonitorState } from '@/features/monitors/types'
import { checksBetween, type TimedCheck } from './checks'
import { type DemoState, iso, newId, type Watch } from './state'

const RECOVERY_THRESHOLD = 2
const DELIVERY_MS = 900

export const isUnresolved = ({ status }: Incident) => status !== 'resolved'

export function addEvent(
  incident: Incident,
  event_type: IncidentEventType,
  time: number,
  message: string | null = null,
) {
  incident.events.push({ id: newId(), event_type, message, created_at: iso(time) })
}

export function sendAlerts(state: DemoState, watch: Watch, event: AlertEvent, time: number) {
  const chosen = state.channels.filter(
    ({ id, enabled }) => enabled && watch.monitor.notification_channel_ids.includes(id),
  )
  for (const { id } of chosen) {
    state.deliveries[id] ??= []
    state.deliveries[id].unshift({
      id: newId(),
      event_type: event,
      status: 'succeeded',
      attempt_count: 1,
      last_attempted_at: iso(time + DELIVERY_MS),
      last_response_status: 200,
      last_error: null,
    })
  }
}

function openIncident(state: DemoState, watch: Watch, time: number) {
  const incident: Incident = {
    id: newId(),
    monitor_id: watch.monitor.id,
    status: 'open',
    opened_at: iso(time),
    acknowledged_at: null,
    resolved_at: null,
    acknowledged_by_id: null,
    resolution_summary: null,
    duration_seconds: null,
    events: [],
  }
  addEvent(incident, 'opened', time)
  state.incidents.unshift(incident)
  sendAlerts(state, watch, 'monitor_down', time)
}

function closeIncident(state: DemoState, watch: Watch, time: number) {
  const incident = state.incidents.find(
    (candidate) => candidate.monitor_id === watch.monitor.id && isUnresolved(candidate),
  )
  sendAlerts(state, watch, 'monitor_recovered', time)
  if (!incident) return
  incident.status = 'resolved'
  incident.resolved_at = iso(time)
  addEvent(incident, 'recovery_detected', time)
  addEvent(incident, 'resolved', time)
}

function nextState(watch: Watch, check: TimedCheck): MonitorState {
  const { current_state, incident_confirmation_threshold } = watch.monitor
  if (check.during_maintenance) return 'maintenance'
  if (!check.success) {
    watch.successes = 0
    watch.failures += 1
    return watch.failures >= incident_confirmation_threshold ? 'down' : current_state
  }
  watch.failures = 0
  watch.successes += 1
  if (current_state === 'down' && watch.successes < RECOVERY_THRESHOLD) return 'down'
  return check.failure_category ? 'degraded' : 'up'
}

function applyCheck(state: DemoState, watch: Watch, check: TimedCheck) {
  const previous = watch.monitor.current_state
  const next = nextState(watch, check)
  watch.monitor.current_state = next
  if (next === 'down' && previous !== 'down') openIncident(state, watch, check.time)
  if (previous === 'down' && (next === 'up' || next === 'degraded')) {
    closeIncident(state, watch, check.time)
  }
  const gotSlow = next === 'degraded' && previous !== 'degraded'
  if (gotSlow) sendAlerts(state, watch, 'monitor_degraded', check.time)
}

export function catchUp(state: DemoState, now: number) {
  const due = state.watches.flatMap((watch) => {
    const checks = checksBetween(watch, state.windows, watch.checkedUntil, now)
    watch.checkedUntil = now
    return checks.map((check) => ({ watch, check }))
  })
  due.sort((one, other) => one.check.time - other.check.time)
  for (const { watch, check } of due) {
    if (watch.monitor.enabled || check.time < now) applyCheck(state, watch, check)
  }
}
