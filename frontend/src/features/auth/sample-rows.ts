import type { TimelineBucket } from '@/features/monitors/types'

const LENGTH = 72

const up: TimelineBucket = { checks: 1, failed: 0, slow: 0, maintenance: 0, average_ms: 120 }
const slow: TimelineBucket = { ...up, slow: 1 }
const failed: TimelineBucket = { ...up, failed: 1 }

const row = (name: string, exceptions: [bucket: TimelineBucket, from: number, to: number][]) => ({
  name,
  buckets: Array.from(
    { length: LENGTH },
    (_, index) => exceptions.find(([, from, to]) => index >= from && index < to)?.[0] ?? up,
  ),
})

export const SAMPLE_ROWS = [
  row('Checkout API', [
    [slow, 61, 69],
    [failed, 69, 72],
  ]),
  row('Flight search', [[slow, 30, 36]]),
  row('Booking site', []),
  row('Hotel partners', [[failed, 18, 21]]),
  row('Sign-in', []),
]
