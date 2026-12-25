import { cn } from '@/shared/lib/cn'
import { BUCKET_COLORS, bucketState, describeBuckets } from './bucket-state'
import type { TimelineBucket } from './types'

interface UptimeBarsProps {
  buckets: TimelineBucket[]
  activeIndex?: number | null
  className?: string
}

export const UptimeBars = ({ buckets, activeIndex = null, className }: UptimeBarsProps) => (
  <div
    role="img"
    aria-label={describeBuckets(buckets)}
    className={cn('flex h-6.5 gap-px sm:gap-0.5', className)}
  >
    {buckets.map((bucket, index) => (
      <span
        key={`${index}-${buckets.length}`}
        className={cn(
          'flex-1 rounded-[2px] transition-opacity',
          BUCKET_COLORS[bucketState(bucket)],
          activeIndex !== null && activeIndex !== index && 'opacity-45',
        )}
      />
    ))}
  </div>
)
