import { z } from '@/shared/lib/zod'
import type { Monitor, MonitorDraft } from '../types'

export const METHODS = ['GET', 'HEAD', 'POST'] as const

const whole = (minimum: number, maximum: number, message: string) =>
  z.coerce.number(message).int(message).min(minimum, message).max(maximum, message)

const CODES_MESSAGE = 'Write codes from 100 to 599, for example 200, 204'

const parseCodes = (text: string) =>
  text
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number)

const isCode = (code: number) => Number.isInteger(code) && code >= 100 && code <= 599

export const monitorSchema = z.object({
  name: z.string().trim().min(1, 'Give the monitor a name'),
  target_url: z.url({
    protocol: /^https?$/,
    error: 'Write a full address, starting with https://',
  }),
  http_method: z.enum(METHODS),
  interval_seconds: z.coerce.number(),
  expected_status_codes: z
    .string()
    .refine((text) => parseCodes(text).length > 0 && parseCodes(text).every(isCode), CODES_MESSAGE),
  max_response_time_ms: whole(1, 120_000, 'Write a number of milliseconds'),
  timeout_seconds: whole(1, 120, 'Write a number from 1 to 120'),
  incident_confirmation_threshold: whole(1, 20, 'Write a number from 1 to 20'),
  body_assertion_substring: z.string().max(1000, 'Use at most 1000 characters'),
  notification_channel_ids: z.array(z.string()),
})

export type MonitorInput = z.input<typeof monitorSchema>
export type MonitorValues = z.output<typeof monitorSchema>

export const EMPTY_MONITOR: MonitorInput = {
  name: '',
  target_url: '',
  http_method: 'GET',
  interval_seconds: 60,
  expected_status_codes: '200',
  max_response_time_ms: 2000,
  timeout_seconds: 10,
  incident_confirmation_threshold: 2,
  body_assertion_substring: '',
  notification_channel_ids: [],
}

export const toInput = (monitor: Monitor): MonitorInput => ({
  ...monitor,
  expected_status_codes: monitor.expected_status_codes.join(', '),
  body_assertion_substring: monitor.body_assertion_substring ?? '',
})

export const toDraft = (values: MonitorValues): MonitorDraft => ({
  ...values,
  expected_status_codes: parseCodes(values.expected_status_codes),
  body_assertion_substring: values.body_assertion_substring || null,
})
