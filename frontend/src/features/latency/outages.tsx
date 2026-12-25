import type { TimelineBucket } from '@/features/monitors/types'
import { spansOf } from './geometry'

const MIN_WIDTH = 4

interface OutagesProps {
  buckets: TimelineBucket[]
  width: number
  height: number
}

export const Outages = ({ buckets, width, height }: OutagesProps) =>
  spansOf(buckets, 'down').map(({ from, to }) => (
    <rect
      key={from}
      x={(from / buckets.length) * width}
      width={Math.max(MIN_WIDTH, ((to - from) / buckets.length) * width - 1)}
      height={height}
      rx={3}
      className="fill-down opacity-85"
    />
  ))
