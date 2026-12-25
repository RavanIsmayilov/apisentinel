import { cn } from '@/shared/lib/cn'
import { formatMs } from '@/shared/lib/numbers'
import { DAY, formatDateTime, formatTime } from '@/shared/lib/time'
import { BUCKET_COLORS, BUCKET_LABELS, bucketState } from './bucket-state'
import type { Timeline, TimelineBucket } from './types'

interface BucketTooltipProps {
  bucket: TimelineBucket
  index: number
  count: number
  timeline: Pick<Timeline, 'range_start' | 'range_end' | 'bucket_seconds'>
}

export function BucketTooltip({ bucket, index, count, timeline }: BucketTooltipProps) {
  const start = Date.parse(timeline.range_start) + index * timeline.bucket_seconds * 1000
  const end = start + timeline.bucket_seconds * 1000
  const isLong = Date.parse(timeline.range_end) - Date.parse(timeline.range_start) > DAY
  const state = bucketState(bucket)
  const position = ((index + 0.5) / count) * 100
  return (
    <div
      className="pointer-events-none absolute bottom-full z-20 mb-2 rounded-xl bg-raised px-3 py-2 text-sm whitespace-nowrap text-soft shadow-popup"
      style={{ left: `${position}%`, transform: `translateX(-${position}%)` }}
    >
      <p className="flex items-center gap-2 text-ink">
        <span className={cn('size-2 rounded-full', BUCKET_COLORS[state])} />
        {BUCKET_LABELS[state]}
        {bucket.average_ms !== null && `, ${formatMs(bucket.average_ms)}`}
      </p>
      <p className="text-muted">
        {isLong ? formatDateTime(start) : formatTime(start)} to {formatTime(end)}
      </p>
    </div>
  )
}
