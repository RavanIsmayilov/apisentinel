import type { AlertEvent } from '@/features/alerts/types'
import type { Incident } from '@/features/incidents/types'
import { Problem } from '../problem'
import { type DemoRequest, find, pageOf, type Routes, record } from '../request'
import { DEMO_USER_ID } from '../sample/team'
import { iso } from '../state'
import { addEvent, isUnresolved, sendAlerts } from '../watcher'
import { startServer } from './server'

const REPAIR_MS = 25_000

const incidentOf = (request: DemoRequest) => find(request.state.incidents, request, 'incident')

function alertAbout({ state, now }: DemoRequest, incident: Incident, event: AlertEvent) {
  const watch = state.watches.find(({ monitor }) => monitor.id === incident.monitor_id)
  if (watch) sendAlerts(state, watch, event, now)
  return watch
}

function acknowledge(request: DemoRequest) {
  const incident = incidentOf(request)
  if (!isUnresolved(incident)) throw new Problem(409, 'cannot acknowledge a resolved incident')
  incident.status = 'acknowledged'
  incident.acknowledged_at = iso(request.now)
  incident.acknowledged_by_id = DEMO_USER_ID
  addEvent(incident, 'acknowledged', request.now, (request.body as { note: string | null }).note)
  record(request, 'incident.acknowledged', incident.id)
  const watch = alertAbout(request, incident, 'incident_acknowledged')
  if (watch) startServer(watch, request.now + REPAIR_MS)
  return incident
}

function resolve(request: DemoRequest) {
  const incident = incidentOf(request)
  const { resolution_summary } = request.body as { resolution_summary: string }
  incident.status = 'resolved'
  incident.resolved_at = iso(request.now)
  incident.resolution_summary = resolution_summary
  addEvent(incident, 'resolved', request.now, resolution_summary)
  record(request, 'incident.resolved', incident.id)
  const watch = alertAbout(request, incident, 'incident_resolved')
  if (watch) startServer(watch, request.now)
  return incident
}

export const incidentRoutes: Routes = {
  'GET /incidents': ({ state, query }) => {
    const status = query.get('status')
    const monitorId = query.get('monitor_id')
    const found = state.incidents.filter(
      (incident) =>
        (!status || incident.status === status) &&
        (!monitorId || incident.monitor_id === monitorId),
    )
    return pageOf(found, query)
  },
  'GET /incidents/:id': incidentOf,
  'POST /incidents/:id/acknowledge': acknowledge,
  'POST /incidents/:id/resolve': resolve,
}
