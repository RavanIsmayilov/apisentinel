import type { Monitor, MonitorDraft } from '@/features/monitors/types'
import { DAY } from '@/shared/lib/time'
import { checksBetween } from '../checks'
import { Problem } from '../problem'
import { type DemoRequest, pageOf, type Routes, record } from '../request'
import { createWatch } from '../sample/monitors'
import { newId, type Watch } from '../state'
import { rangeStart, statisticsOf, timelineOf } from '../statistics'
import { catchUp } from '../watcher'

const CHECK_HISTORY = 2 * DAY

function watchOf({ state, params }: DemoRequest) {
  const watch = state.watches.find(({ monitor }) => monitor.id === params.id)
  if (!watch) throw new Problem(404, 'monitor not found')
  return watch
}

function requireFreeName({ state }: DemoRequest, name: string, current?: Watch) {
  const taken = state.watches.some((watch) => watch !== current && watch.monitor.name === name)
  if (taken) throw new Problem(409, 'a monitor with this name already exists')
}

function create(request: DemoRequest) {
  const draft = request.body as MonitorDraft
  requireFreeName(request, draft.name)
  const watch = createWatch(newId(), draft, request.now)
  request.state.watches.unshift(watch)
  record(request, 'monitor.created', watch.monitor.id)
  catchUp(request.state, request.now)
  return watch.monitor
}

function setEnabled({ monitor, pauses }: Watch, enabled: boolean, now: number) {
  if (enabled === monitor.enabled) return
  monitor.enabled = enabled
  monitor.current_state = enabled ? 'unknown' : 'paused'
  const pause = pauses.at(-1)
  if (!enabled) pauses.push({ start: now, end: Number.POSITIVE_INFINITY })
  else if (pause) pause.end = now
}

function update(request: DemoRequest) {
  const watch = watchOf(request)
  const { enabled, ...changes } = request.body as Partial<Monitor>
  if (changes.name) requireFreeName(request, changes.name, watch)
  Object.assign(watch.monitor, changes)
  if (enabled !== undefined) setEnabled(watch, enabled, request.now)
  record(request, 'monitor.updated', watch.monitor.id)
  return watch.monitor
}

function remove(request: DemoRequest) {
  const watch = watchOf(request)
  const { state } = request
  state.watches.splice(state.watches.indexOf(watch), 1)
  state.incidents = state.incidents.filter(({ monitor_id }) => monitor_id !== watch.monitor.id)
  record(request, 'monitor.deleted', watch.monitor.id)
}

function runCheck(request: DemoRequest) {
  const watch = watchOf(request)
  if (!watch.monitor.enabled) {
    throw new Problem(409, 'cannot run a check for a disabled monitor')
  }
  const time = request.now + 1
  watch.manualChecks.push(time)
  record(request, 'monitor.manual_check_triggered', watch.monitor.id)
  catchUp(request.state, time)
  return checksBetween(watch, request.state.windows, request.now, time).at(-1)
}

function timeline({ state, now, query }: DemoRequest) {
  const start = rangeStart(query.get('range'), now)
  const count = Number(query.get('buckets') ?? 96)
  const monitorId = query.get('monitor_id')
  const chosen = state.watches.filter(({ monitor }) => !monitorId || monitor.id === monitorId)
  return {
    range_start: new Date(start).toISOString(),
    range_end: new Date(now).toISOString(),
    bucket_seconds: (now - start) / 1000 / count,
    monitors: chosen.map((watch) => {
      const checks = checksBetween(watch, state.windows, start, now)
      return timelineOf(watch.monitor.id, checks, { start, end: now, count })
    }),
  }
}

function statistics(request: DemoRequest) {
  const { state, now, query } = request
  const watch = watchOf(request)
  const start = rangeStart(query.get('range'), now)
  const incidents = state.incidents.filter(
    ({ monitor_id, opened_at }) =>
      monitor_id === watch.monitor.id && Date.parse(opened_at) >= start,
  )
  return statisticsOf(checksBetween(watch, state.windows, start, now), incidents.length)
}

export const monitorRoutes: Routes = {
  'GET /monitors': ({ state, query }) =>
    pageOf(
      state.watches.map(({ monitor }) => monitor),
      query,
    ),
  'POST /monitors': create,
  'GET /monitors/:id': (request) => watchOf(request).monitor,
  'PATCH /monitors/:id': update,
  'DELETE /monitors/:id': remove,
  'POST /monitors/:id/checks/run': runCheck,
  'GET /monitors/:id/checks': (request) => {
    const { state, now, query } = request
    const checks = checksBetween(watchOf(request), state.windows, now - CHECK_HISTORY, now)
    return pageOf(checks.reverse(), query)
  },
  'GET /statistics/timeline': timeline,
  'GET /statistics/monitors/:id': statistics,
}
