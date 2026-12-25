import { formatMs, formatUptime } from '@/shared/lib/numbers'
import { useStatistics } from './api'
import type { Range } from './ranges'
import type { MonitorStatistics } from './types'

const describe = (statistics: MonitorStatistics) => {
  const { successful_checks, failed_checks, percentiles } = statistics
  const checks = successful_checks + failed_checks
  return [
    ['Uptime', formatUptime(checks ? statistics.uptime_percentage : null)],
    ['Average response', formatMs(statistics.average_response_time_ms)],
    ['95% answer within', formatMs(percentiles.p95_ms)],
    ['Failed checks', `${failed_checks.toLocaleString('en')} of ${checks.toLocaleString('en')}`],
  ] as const
}

export function StatisticsLine({ monitorId, range }: { monitorId: string; range: Range }) {
  const { data } = useStatistics(monitorId, range)
  if (!data) return null
  return (
    <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-rule pt-5 sm:grid-cols-4">
      {describe(data).map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="mt-0.5 text-lg font-medium text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
