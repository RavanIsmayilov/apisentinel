import { spansOf } from '@/features/latency/geometry'
import { formatMs } from '@/shared/lib/numbers'
import { formatTime } from '@/shared/lib/time'
import type { Monitor, MonitorTimeline, Timeline } from './types'

interface Evidence {
  monitor: Monitor
  timeline: Timeline
  row: MonitorTimeline
  downSince?: string
}

const symptomOf = ({ expected_status_codes }: Monitor, { latest }: MonitorTimeline) => {
  const code = latest?.http_status_code
  if (!code) return 'stopped answering'
  return expected_status_codes.includes(code)
    ? 'started giving the wrong answer'
    : `started answering ${code}`
}

function slowBeforeOutage({ timeline, row: { buckets } }: Evidence) {
  const outage = spansOf(buckets, 'down').at(-1)
  const slowdown = spansOf(buckets, 'slow').at(-1)
  if (!outage || !slowdown || slowdown.to !== outage.from) return null
  return Date.parse(timeline.range_start) + slowdown.from * timeline.bucket_seconds * 1000
}

export function describeTrouble(evidence: Evidence) {
  const { monitor, row, downSince } = evidence
  if (monitor.current_state === 'degraded') {
    const latest = formatMs(row.latest?.duration_ms ?? null)
    return `The last answer took ${latest}. The limit is ${formatMs(monitor.max_response_time_ms)}.`
  }
  const symptom = symptomOf(monitor, row)
  const since = downSince ? ` at ${formatTime(downSince)}` : ''
  const slowSince = slowBeforeOutage(evidence)
  return slowSince
    ? `It got slower from ${formatTime(slowSince)}, then ${symptom}${since}.`
    : `It ${symptom}${since}.`
}
