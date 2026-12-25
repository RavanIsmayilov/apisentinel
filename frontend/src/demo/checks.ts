import { phaseOf } from '@/features/maintenance/schedule'
import type { MaintenanceWindow } from '@/features/maintenance/types'
import type { Check } from '@/features/monitors/types'
import { answerOf } from './service'
import { iso, type Watch } from './state'

export interface TimedCheck extends Check {
  time: number
}

const inPeriod = (time: number, from: number, to: number) => time > from && time <= to

function timesBetween({ monitor, since, manualChecks, pauses }: Watch, from: number, to: number) {
  const interval = monitor.interval_seconds * 1000
  const first = Math.max(0, Math.floor((from - since) / interval) + 1)
  const times: number[] = []
  for (let time = since + first * interval; time <= to; time += interval) {
    if (!pauses.some(({ start, end }) => time >= start && time < end)) times.push(time)
  }
  const extra = manualChecks.filter((time) => inPeriod(time, from, to))
  return extra.length ? [...times, ...extra].sort((one, other) => one - other) : times
}

export function checksBetween(
  watch: Watch,
  windows: MaintenanceWindow[],
  from: number,
  to: number,
): TimedCheck[] {
  const { monitor, service } = watch
  const relevant = windows.filter(({ monitor_id }) => !monitor_id || monitor_id === monitor.id)
  return timesBetween(watch, from, to).map((time) => ({
    id: `${monitor.id}-${time}`,
    time,
    started_at: iso(time),
    during_maintenance: relevant.some((window) => phaseOf(window, time) === 'active'),
    ...answerOf(service, monitor, time),
  }))
}
