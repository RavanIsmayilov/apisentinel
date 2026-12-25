import type { DemoServer } from '@/features/demo/api'
import { Problem } from '../problem'
import type { DemoRequest, Routes } from '../request'
import { CHECKOUT_ID } from '../sample/monitors'
import type { Watch } from '../state'

const FAILURE_CODE = 503

const isStopped = ({ service }: Watch, now: number) =>
  service.outages.some(({ start, end }) => now >= start && now < end)

export function startServer({ service }: Watch, time: number) {
  for (const outage of service.outages) outage.end = Math.min(outage.end, time)
}

function stopServer({ service }: Watch, time: number) {
  service.outages.push({ start: time, end: Number.POSITIVE_INFINITY, code: FAILURE_CODE })
}

function checkoutOf({ state }: DemoRequest) {
  const watch = state.watches.find(({ monitor }) => monitor.id === CHECKOUT_ID)
  if (!watch) throw new Problem(404, 'monitor not found')
  return watch
}

const describe = (watch: Watch, now: number): DemoServer => ({
  id: watch.monitor.id,
  name: watch.monitor.name,
  stopped: isStopped(watch, now),
})

function switchServer(request: DemoRequest) {
  const watch = checkoutOf(request)
  const { stopped } = request.body as Pick<DemoServer, 'stopped'>
  if (stopped !== isStopped(watch, request.now)) {
    if (stopped) stopServer(watch, request.now)
    else startServer(watch, request.now)
  }
  return describe(watch, request.now)
}

export const serverRoutes: Routes = {
  'GET /demo/server': (request) => describe(checkoutOf(request), request.now),
  'POST /demo/server': switchServer,
}
