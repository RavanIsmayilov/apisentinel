import type { Range } from '@/features/monitors/ranges'
import type { MonitorStatistics, MonitorTimeline, TimelineBucket } from '@/features/monitors/types'
import { DAY } from '@/shared/lib/time'
import type { TimedCheck } from './checks'

const RANGES: Record<Range, number> = {
  last_hour: DAY / 24,
  last_24_hours: DAY,
  last_7_days: 7 * DAY,
  last_30_days: 30 * DAY,
}

export const rangeStart = (range: string | null, now: number) =>
  now - (RANGES[range as Range] ?? DAY)

const average = (values: number[]) =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null

const percentile = (sorted: number[], share: number) =>
  sorted[Math.min(sorted.length - 1, Math.ceil(share * sorted.length) - 1)] ?? null

const isFailure = ({ success, during_maintenance }: TimedCheck) => !success && !during_maintenance

const uptimeOf = (checks: TimedCheck[]) => {
  const counted = checks.filter(({ during_maintenance }) => !during_maintenance)
  if (!counted.length) return null
  return (1 - counted.filter(isFailure).length / counted.length) * 100
}

const bucketOf = (checks: TimedCheck[]): TimelineBucket => ({
  checks: checks.length,
  failed: checks.filter(isFailure).length,
  slow: checks.filter(({ failure_category }) => failure_category === 'response_too_slow').length,
  maintenance: checks.filter(({ during_maintenance }) => during_maintenance).length,
  average_ms: average(checks.map(({ duration_ms }) => duration_ms)),
})

interface Slice {
  start: number
  end: number
  count: number
}

export function timelineOf(
  monitorId: string,
  checks: TimedCheck[],
  { start, end, count }: Slice,
): MonitorTimeline {
  const groups: TimedCheck[][] = Array.from({ length: count }, () => [])
  for (const check of checks) {
    const position = Math.floor(((check.time - start) / (end - start)) * count)
    groups[Math.min(count - 1, position)]?.push(check)
  }
  return {
    monitor_id: monitorId,
    uptime_percentage: uptimeOf(checks),
    latest: checks.at(-1) ?? null,
    buckets: groups.map(bucketOf),
  }
}

export function statisticsOf(checks: TimedCheck[], incidentCount: number): MonitorStatistics {
  const durations = checks.map(({ duration_ms }) => duration_ms).sort((one, other) => one - other)
  const failed = checks.filter(isFailure).length
  return {
    uptime_percentage: uptimeOf(checks) ?? 0,
    average_response_time_ms: average(durations),
    percentiles: {
      p50_ms: percentile(durations, 0.5),
      p95_ms: percentile(durations, 0.95),
      p99_ms: percentile(durations, 0.99),
    },
    successful_checks: checks.length - failed,
    failed_checks: failed,
    incident_count: incidentCount,
  }
}
