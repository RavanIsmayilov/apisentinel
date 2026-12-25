import { BucketTooltip } from './bucket-tooltip'
import type { Timeline, TimelineBucket } from './types'
import { UptimeBars } from './uptime-bars'
import { useBucketPointer } from './use-bucket-pointer'

interface UptimeStripProps {
  timeline: Timeline
  buckets: TimelineBucket[]
}

export function UptimeStrip({ timeline, buckets }: UptimeStripProps) {
  const { index, handlers } = useBucketPointer(buckets.length)
  const active = index === null ? undefined : buckets[index]
  return (
    <div className="relative" {...handlers}>
      <UptimeBars buckets={buckets} activeIndex={index} />
      {active && index !== null && (
        <BucketTooltip bucket={active} index={index} count={buckets.length} timeline={timeline} />
      )}
    </div>
  )
}
