import type { Check, FailureCategory, Monitor } from '@/features/monitors/types'
import { DAY } from '@/shared/lib/time'
import { noise } from './random'

interface Period {
  start: number
  end: number
}

interface Outage extends Period {
  code: number | null
}

interface Slowdown extends Period {
  factor: number
}

export interface Service {
  seed: number
  typicalMs: number
  outages: Outage[]
  slowdowns: Slowdown[]
}

export type Answer = Pick<
  Check,
  'duration_ms' | 'http_status_code' | 'success' | 'failure_category'
>

const FAST_FAILURE_MS = 34
const JITTER = 0.3
const SPIKE_CHANCE = 0.004
const SPIKE_FACTOR = 1.2

const during =
  (time: number) =>
  ({ start, end }: Period) =>
    time >= start && time < end

const failed = (
  failure_category: FailureCategory,
  duration_ms: number,
  http_status_code: number | null = null,
): Answer => ({ success: false, failure_category, duration_ms, http_status_code })

function latencyAt({ seed, typicalMs, slowdowns }: Service, time: number) {
  const step = Math.floor(time / 1000)
  const dayWave = 1 + 0.16 * Math.sin((time / DAY) * 2 * Math.PI)
  const jitter = 1 - JITTER / 2 + JITTER * noise(seed, step)
  const spike = noise(seed + 1, step) < SPIKE_CHANCE ? SPIKE_FACTOR : 1
  const slowdown = slowdowns.find(during(time))?.factor ?? 1
  return Math.round(typicalMs * dayWave * jitter * spike * slowdown)
}

export function answerOf(service: Service, monitor: Monitor, time: number): Answer {
  const outage = service.outages.find(during(time))
  if (outage && outage.code === null) return failed('timeout', monitor.timeout_seconds * 1000)
  if (outage) return failed('unexpected_status', FAST_FAILURE_MS, outage.code)

  const duration_ms = latencyAt(service, time)
  if (duration_ms >= monitor.timeout_seconds * 1000) return failed('timeout', duration_ms)
  return {
    success: true,
    duration_ms,
    http_status_code: monitor.expected_status_codes[0] ?? 200,
    failure_category: duration_ms > monitor.max_response_time_ms ? 'response_too_slow' : null,
  }
}
