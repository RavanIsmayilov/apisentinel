import type { Monitor } from '@/features/monitors/types'
import { DAY } from '@/shared/lib/time'
import { seedOf } from '../random'
import type { Service } from '../service'
import { iso, type Watch } from '../state'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

const HISTORY = 30 * DAY

export const CHECKOUT_ID = 'checkout'
export const BOOKING_SITE_ID = 'booking-site'

type Settings = Partial<Monitor> & Pick<Monitor, 'name' | 'target_url'>

export function createWatch(
  id: string,
  settings: Settings,
  since: number,
  service: Partial<Service> = {},
): Watch {
  const seed = seedOf(settings.target_url)
  return {
    monitor: {
      id,
      http_method: 'GET',
      interval_seconds: 60,
      timeout_seconds: 10,
      expected_status_codes: [200],
      max_response_time_ms: 2000,
      body_assertion_substring: null,
      incident_confirmation_threshold: 2,
      notification_channel_ids: [],
      created_at: iso(since),
      ...settings,
      enabled: true,
      current_state: 'unknown',
    },
    service: {
      seed,
      typicalMs: 60 + (Math.abs(seed) % 180),
      outages: [],
      slowdowns: [],
      ...service,
    },
    since,
    checkedUntil: since - 1,
    manualChecks: [],
    pauses: [],
    failures: 0,
    successes: 0,
  }
}

const lasting = (start: number, length: number) => ({ start, end: start + length })

export function sampleWatches(now: number, channelIds: string[]): Watch[] {
  const [ops = '', oncall = ''] = channelIds
  const ago = (time: number) => now - time
  const sample = (id: string, settings: Settings, service: Partial<Service>, offset: number) =>
    createWatch(id, settings, ago(HISTORY) + offset * 1000, service)

  return [
    sample(
      CHECKOUT_ID,
      {
        name: 'Checkout API',
        target_url: 'https://api.silkroad.example/checkout/health',
        interval_seconds: 30,
        max_response_time_ms: 350,
        notification_channel_ids: [ops, oncall],
      },
      {
        typicalMs: 210,
        outages: [
          { ...lasting(ago(13 * MINUTE), Number.POSITIVE_INFINITY), code: 503 },
          { ...lasting(ago(9.3 * DAY), 26 * MINUTE), code: 502 },
        ],
        slowdowns: [{ ...lasting(ago(118 * MINUTE), 105 * MINUTE), factor: 2.3 }],
      },
      4,
    ),
    sample(
      'flight-search',
      {
        name: 'Flight search',
        target_url: 'https://search.silkroad.example/flights?from=GYD&to=IST',
        max_response_time_ms: 700,
        notification_channel_ids: [ops],
      },
      {
        typicalMs: 340,
        slowdowns: [
          { ...lasting(ago(80 * MINUTE), 110 * MINUTE), factor: 2.4 },
          { ...lasting(ago(15.6 * DAY), 3 * HOUR), factor: 2.5 },
        ],
      },
      11,
    ),
    sample(
      BOOKING_SITE_ID,
      {
        name: 'Booking site',
        target_url: 'https://www.silkroad.example',
        notification_channel_ids: [ops],
      },
      { typicalMs: 121 },
      19,
    ),
    sample(
      'sign-in',
      { name: 'Sign-in', target_url: 'https://auth.silkroad.example/health' },
      { typicalMs: 57, outages: [{ ...lasting(ago(21.2 * DAY), 8 * MINUTE), code: null }] },
      27,
    ),
    sample(
      'hotel-partners',
      {
        name: 'Hotel partners',
        target_url: 'https://partners.silkroad.example/v2/hotels',
        interval_seconds: 300,
        notification_channel_ids: [ops],
      },
      {
        typicalMs: 240,
        outages: [
          { ...lasting(ago(16.3 * HOUR), 34 * MINUTE), code: null },
          { ...lasting(ago(5.4 * DAY), 52 * MINUTE), code: 500 },
        ],
      },
      36,
    ),
    sample(
      'photo-cdn',
      {
        name: 'Photo CDN',
        target_url: 'https://img.silkroad.example/ping.jpg',
        http_method: 'HEAD',
      },
      { typicalMs: 28 },
      43,
    ),
    sample(
      'payment-callbacks',
      {
        name: 'Payment callbacks',
        target_url: 'https://hooks.silkroad.example/payments',
        http_method: 'POST',
        expected_status_codes: [202],
        notification_channel_ids: [ops, oncall],
      },
      { typicalMs: 91 },
      52,
    ),
  ]
}
