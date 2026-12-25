import { LatencyChart } from '@/features/latency/latency-chart'
import { Card } from '@/shared/ui/card'
import { QueryBoundary } from '@/shared/ui/query-boundary'
import { Segmented } from '@/shared/ui/segmented'
import { useTimeline } from './api'
import { RANGE_OPTIONS, type Range } from './ranges'
import { StatisticsLine } from './statistics-line'
import { UptimeStrip } from './uptime-strip'

interface ResponseCardProps {
  monitorId: string
  range: Range
  onRangeChange: (range: Range) => void
}

export function ResponseCard({ monitorId, range, onRangeChange }: ResponseCardProps) {
  const query = useTimeline(range, monitorId)
  return (
    <Card
      title="Response time"
      actions={
        <Segmented label="Period" options={RANGE_OPTIONS} value={range} onChange={onRangeChange} />
      }
    >
      <QueryBoundary query={query}>
        {(timeline) => {
          const buckets = timeline.monitors[0]?.buckets ?? []
          return (
            <>
              <LatencyChart timeline={timeline} buckets={buckets} height={220} />
              <div className="mt-4 pl-13">
                <UptimeStrip timeline={timeline} buckets={buckets} />
              </div>
            </>
          )
        }}
      </QueryBoundary>
      <StatisticsLine monitorId={monitorId} range={range} />
    </Card>
  )
}
