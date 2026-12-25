import { describe, expect, it } from 'vitest'
import { describeSchedule, phaseOf } from './schedule'
import type { MaintenanceWindow } from './types'

const base = { id: '1', enabled: true, monitor_id: null, reason: null }

const weekly: MaintenanceWindow = {
  ...base,
  recurrence: 'weekly',
  weekday: 6,
  start_time_utc: '23:30:00',
  duration_minutes: 90,
}

const once: MaintenanceWindow = {
  ...base,
  recurrence: 'one_time',
  start_at: '2026-12-27T10:00:00Z',
  end_at: '2026-12-27T11:00:00Z',
}

const at = (time: string) => Date.parse(`2026-12-${time}:00Z`)

describe('maintenance schedule', () => {
  it('follows a weekly window over midnight', () => {
    expect(phaseOf(weekly, at('27T23:29'))).toBe('planned')
    expect(phaseOf(weekly, at('27T23:30'))).toBe('active')
    expect(phaseOf(weekly, at('28T00:59'))).toBe('active')
    expect(phaseOf(weekly, at('28T01:00'))).toBe('planned')
  })

  it('ends a one-time window', () => {
    expect(phaseOf(once, at('27T09:59'))).toBe('planned')
    expect(phaseOf(once, at('27T10:30'))).toBe('active')
    expect(phaseOf(once, at('27T11:00'))).toBe('over')
    expect(phaseOf({ ...once, enabled: false }, at('27T10:30'))).toBe('off')
  })

  it('describes a weekly window', () => {
    expect(describeSchedule(weekly)).toBe('Every Sunday at 23:30 UTC, 1 h 30 min')
  })
})
