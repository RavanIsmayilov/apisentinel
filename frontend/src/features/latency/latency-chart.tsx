import { bucketState, describeBuckets } from '@/features/monitors/bucket-state'
import { BucketTooltip } from '@/features/monitors/bucket-tooltip'
import type { Timeline, TimelineBucket } from '@/features/monitors/types'
import { useBucketPointer } from '@/features/monitors/use-bucket-pointer'
import { TimeAxis, ValueAxis } from './axes'
import { Crosshair } from './crosshair'
import { niceMaximum } from './geometry'
import { LatencyLines } from './latency-lines'
import { Outages } from './outages'
import { useWidth } from './use-width'

const LEFT = 52
const TOP = 10
const BOTTOM = 30

interface LatencyChartProps {
  timeline: Pick<Timeline, 'range_start' | 'range_end' | 'bucket_seconds'>
  buckets: TimelineBucket[]
  height?: number
}

export function LatencyChart({ timeline, buckets, height = 180 }: LatencyChartProps) {
  const { element, width: fullWidth } = useWidth<HTMLDivElement>()
  const { index, handlers } = useBucketPointer(buckets.length)
  const width = Math.max(0, fullWidth - LEFT)
  const averages = buckets.map((bucket) =>
    bucketState(bucket) === 'down' ? 0 : (bucket.average_ms ?? 0),
  )
  const plot = { width, height, maximum: niceMaximum(Math.max(...averages) * 1.1) }
  const active = index === null ? undefined : buckets[index]
  return (
    <div ref={element} className="relative">
      <svg
        role="img"
        aria-label={`Response time. ${describeBuckets(buckets)}`}
        width="100%"
        height={TOP + height + BOTTOM}
        className="block"
      >
        {width > 0 && (
          <g transform={`translate(${LEFT} ${TOP})`}>
            <ValueAxis {...plot} />
            <LatencyLines buckets={buckets} plot={plot} />
            <Outages buckets={buckets} width={width} height={height} />
            <TimeAxis
              start={Date.parse(timeline.range_start)}
              end={Date.parse(timeline.range_end)}
              width={width}
              height={height}
            />
            {active && index !== null && (
              <Crosshair bucket={active} index={index} count={buckets.length} plot={plot} />
            )}
          </g>
        )}
      </svg>
      <div className="absolute right-0" style={{ left: LEFT, top: TOP, height }} {...handlers}>
        {active && index !== null && (
          <BucketTooltip bucket={active} index={index} count={buckets.length} timeline={timeline} />
        )}
      </div>
    </div>
  )
}
