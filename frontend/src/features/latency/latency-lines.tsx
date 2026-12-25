import { useId } from 'react'
import type { TimelineBucket } from '@/features/monitors/types'
import { areaOf, linesOf, type Plot, pathOf } from './geometry'

export function LatencyLines({ buckets, plot }: { buckets: TimelineBucket[]; plot: Plot }) {
  const gradient = useId()
  return (
    <>
      <defs>
        <linearGradient id={gradient} x2="0" y2="1">
          <stop className="[stop-color:var(--color-brand)]" stopOpacity="0.45" />
          <stop offset="1" className="[stop-color:var(--color-brand)]" stopOpacity="0" />
        </linearGradient>
      </defs>
      {linesOf(buckets, plot).map((line) => (
        <g key={line[0]?.[0]}>
          <path d={areaOf(line, plot.height)} fill={`url(#${gradient})`} />
          <path
            d={pathOf(line)}
            className="fill-none stroke-line stroke-2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  )
}
