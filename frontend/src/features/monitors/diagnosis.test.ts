import { describe, expect, it } from 'vitest'
import { describeTrouble } from './diagnosis'
import type { Monitor, MonitorTimeline, Timeline, TimelineBucket } from './types'

const bucket = (changes: Partial<TimelineBucket> = {}): TimelineBucket => ({
  checks: 1,
  failed: 0,
  slow: 0,
  maintenance: 0,
  average_ms: 100,
  ...changes,
})

const start = new Date(2026, 0, 1, 12, 0)

const describeWith = (code: number | null, buckets: TimelineBucket[], state = 'down') => {
  const row = {
    latest: { duration_ms: 900, http_status_code: code },
    buckets,
  } as MonitorTimeline
  return describeTrouble({
    monitor: {
      current_state: state,
      expected_status_codes: [200],
      max_response_time_ms: 500,
    } as Monitor,
    timeline: { range_start: start.toISOString(), bucket_seconds: 900 } as Timeline,
    row,
    downSince: new Date(2026, 0, 1, 12, 40).toISOString(),
  })
}

describe('describeTrouble', () => {
  it('names the status code and the time', () => {
    expect(describeWith(503, [bucket(), bucket({ failed: 1 })])).toBe(
      'It started answering 503 at 12:40.',
    )
  })

  it('mentions a slowdown that led to the outage', () => {
    const buckets = [bucket(), bucket({ slow: 1 }), bucket({ slow: 1 }), bucket({ failed: 1 })]
    expect(describeWith(null, buckets)).toBe(
      'It got slower from 12:15, then stopped answering at 12:40.',
    )
  })

  it('does not blame an expected status code', () => {
    expect(describeWith(200, [bucket({ failed: 1 })])).toBe(
      'It started giving the wrong answer at 12:40.',
    )
  })

  it('compares a slow answer with the limit', () => {
    expect(describeWith(200, [bucket({ slow: 1 })], 'degraded')).toBe(
      'The last answer took 900 ms. The limit is 500 ms.',
    )
  })
})
