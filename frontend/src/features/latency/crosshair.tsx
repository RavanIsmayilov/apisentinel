import type { TimelineBucket } from '@/features/monitors/types'
import { type Plot, xOf, yOf } from './geometry'

interface CrosshairProps {
  bucket: TimelineBucket
  index: number
  count: number
  plot: Plot
}

export function Crosshair({ bucket, index, count, plot }: CrosshairProps) {
  const x = xOf(index, count, plot.width)
  return (
    <g>
      <line x1={x} x2={x} y2={plot.height} className="stroke-muted" />
      {bucket.average_ms !== null && !bucket.failed && (
        <circle
          cx={x}
          cy={yOf(bucket.average_ms, plot)}
          r={5}
          className="fill-line stroke-card stroke-2"
        />
      )}
    </g>
  )
}
