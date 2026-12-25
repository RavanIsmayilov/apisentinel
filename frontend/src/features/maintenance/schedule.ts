import { DAY, formatDateTime, formatDuration, formatTime } from '@/shared/lib/time'
import type { MaintenanceWindow } from './types'

export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]

const MINUTE = 60_000

export type WindowPhase = 'off' | 'active' | 'planned' | 'over'

function bounds(window: MaintenanceWindow, now: number) {
  if (window.recurrence === 'one_time') {
    return { start: Date.parse(window.start_at), end: Date.parse(window.end_at) }
  }
  const [hours = 0, minutes = 0] = window.start_time_utc.split(':').map(Number)
  const today = new Date(now)
  const daysSince = (today.getUTCDay() + 6 - window.weekday) % 7
  const start = new Date(now).setUTCHours(hours, minutes, 0, 0) - daysSince * DAY
  const latest = start > now ? start - 7 * DAY : start
  return { start: latest, end: latest + window.duration_minutes * MINUTE }
}

export function phaseOf(window: MaintenanceWindow, now: number): WindowPhase {
  if (!window.enabled) return 'off'
  const { start, end } = bounds(window, now)
  if (now >= start && now < end) return 'active'
  return window.recurrence === 'weekly' || now < start ? 'planned' : 'over'
}

export function describeSchedule(window: MaintenanceWindow) {
  if (window.recurrence === 'weekly') {
    const time = window.start_time_utc.slice(0, 5)
    const duration = formatDuration(window.duration_minutes * MINUTE)
    return `Every ${WEEKDAYS[window.weekday]} at ${time} UTC, ${duration}`
  }
  const { start_at, end_at } = window
  const isShort = new Date(start_at).toDateString() === new Date(end_at).toDateString()
  return `${formatDateTime(start_at)} to ${isShort ? formatTime(end_at) : formatDateTime(end_at)}`
}
