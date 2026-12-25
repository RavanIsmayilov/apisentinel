import { type BucketState, bucketState } from '@/features/monitors/bucket-state'
import type { TimelineBucket } from '@/features/monitors/types'

export interface Span {
  from: number
  to: number
}

const STEPS = [1, 2, 4, 5, 8, 10]

export function niceMaximum(value: number) {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(value, 10)))
  const step = STEPS.find((candidate) => candidate * magnitude >= value) ?? 10
  return step * magnitude
}

export function spansOf(buckets: TimelineBucket[], state: BucketState) {
  const spans: Span[] = []
  buckets.forEach((bucket, index) => {
    if (bucketState(bucket) !== state) return
    const last = spans.at(-1)
    if (last?.to === index) last.to = index + 1
    else spans.push({ from: index, to: index + 1 })
  })
  return spans
}

export interface Plot {
  width: number
  height: number
  maximum: number
}

export const xOf = (index: number, count: number, width: number) => ((index + 0.5) / count) * width

export const yOf = (value: number, { height, maximum }: Plot) => height - (value / maximum) * height

export type Point = [x: number, y: number]

export function linesOf(buckets: TimelineBucket[], plot: Plot): Point[][] {
  const lines: Point[][] = [[]]
  buckets.forEach((bucket, index) => {
    if (bucket.average_ms === null) return
    if (bucketState(bucket) === 'down') {
      lines.push([])
      return
    }
    lines.at(-1)?.push([xOf(index, buckets.length, plot.width), yOf(bucket.average_ms, plot)])
  })
  return lines.filter((line) => line.length > 0)
}

export const pathOf = (line: Point[]) =>
  line.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

export const areaOf = (line: Point[], height: number) =>
  `${pathOf(line)}L${line.at(-1)?.[0].toFixed(1)} ${height}L${line[0]?.[0].toFixed(1)} ${height}Z`
