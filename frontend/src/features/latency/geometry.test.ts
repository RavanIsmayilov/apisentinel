import { describe, expect, it } from 'vitest'
import type { TimelineBucket } from '@/features/monitors/types'
import { areaOf, linesOf, niceMaximum, spansOf } from './geometry'

const up = (average_ms: number): TimelineBucket => ({
  checks: 1,
  failed: 0,
  slow: 0,
  maintenance: 0,
  average_ms,
})
const down: TimelineBucket = { ...up(30), failed: 1 }
const empty: TimelineBucket = { ...up(0), checks: 0, average_ms: null }

describe('latency geometry', () => {
  it('rounds the scale up to a readable number', () => {
    expect([7, 121, 401, 760, 1000, 1001].map(niceMaximum)).toEqual([10, 200, 500, 800, 1000, 2000])
  })

  it('joins neighbouring buckets of the same state', () => {
    expect(spansOf([up(1), down, down, up(1), down], 'down')).toEqual([
      { from: 1, to: 3 },
      { from: 4, to: 5 },
    ])
  })

  it('breaks the line at an outage and bridges a bucket without checks', () => {
    const plot = { width: 60, height: 100, maximum: 100 }
    const lines = linesOf([up(50), empty, up(100), down, up(0), up(0)], plot)
    expect(lines).toEqual([
      [
        [5, 50],
        [25, 0],
      ],
      [
        [45, 100],
        [55, 100],
      ],
    ])
    expect(areaOf(lines[0] ?? [], 100)).toBe('M5.0 50.0L25.0 0.0L25.0 100L5.0 100Z')
  })
})
