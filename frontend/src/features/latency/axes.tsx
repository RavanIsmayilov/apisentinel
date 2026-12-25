import { formatMs } from '@/shared/lib/numbers'
import { DAY, formatDay, formatTime } from '@/shared/lib/time'
import type { Plot } from './geometry'

const TICK_WIDTH = 170

const LABEL_GAP = 22

export const ValueAxis = ({ width, height, maximum }: Plot) =>
  [0, 0.5, 1].map((share) => {
    const y = height - share * height
    return (
      <g key={share}>
        <line x2={width} y1={y} y2={y} className="stroke-rule" />
        <text x={-10} y={y + 4} textAnchor="end" className="fill-muted text-xs">
          {share ? (share * maximum).toLocaleString('en') : formatMs(0)}
        </text>
      </g>
    )
  })

interface TimeAxisProps {
  start: number
  end: number
  width: number
  height: number
}

export function TimeAxis({ start, end, width, height }: TimeAxisProps) {
  const steps = Math.min(3, Math.max(1, Math.floor(width / TICK_WIDTH)))
  const format = end - start > DAY ? formatDay : formatTime
  return Array.from({ length: steps + 1 }, (_, index) => {
    const share = index / steps
    const anchor = index === 0 ? 'start' : index === steps ? 'end' : 'middle'
    return (
      <text
        key={share}
        x={share * width}
        y={height + LABEL_GAP}
        textAnchor={anchor}
        className="fill-muted text-xs"
      >
        {format(start + share * (end - start))}
      </text>
    )
  })
}
