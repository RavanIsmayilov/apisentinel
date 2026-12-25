import { describe, expect, it } from 'vitest'
import { emptyWindow, toWindow, windowSchema } from './schema'

const now = new Date(2026, 11, 25, 15, 0).getTime()

describe('maintenance form', () => {
  it('plans a one-time window in local time', () => {
    const window = toWindow({ ...emptyWindow(now), time: '23:30', duration: '60' })
    expect(window).toEqual({
      monitor_id: null,
      reason: null,
      recurrence: 'one_time',
      start_at: new Date(2026, 11, 25, 23, 30).toISOString(),
      end_at: new Date(2026, 11, 26, 0, 30).toISOString(),
    })
  })

  it('plans a weekly window', () => {
    const values = { ...emptyWindow(now), recurrence: 'weekly', time: '02:00', monitor: 'm1' }
    expect(toWindow(windowSchema.parse(values))).toEqual({
      monitor_id: 'm1',
      reason: null,
      recurrence: 'weekly',
      weekday: 6,
      start_time_utc: '02:00',
      duration_minutes: 60,
    })
  })

  it('refuses a time that does not exist', () => {
    expect(windowSchema.safeParse({ ...emptyWindow(now), time: '24:10' }).success).toBe(false)
  })
})
