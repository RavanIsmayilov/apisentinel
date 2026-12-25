import { DAY, formatWeekday } from '@/shared/lib/time'
import { z } from '@/shared/lib/zod'
import { WEEKDAYS } from '../schedule'
import type { NewWindow } from '../types'

export const EVERY_MONITOR = 'all'

const PLANNING_DAYS = 30
const DURATIONS = [15, 30, 60, 120, 240, 480]
const MINUTE = 60_000

export const windowSchema = z.object({
  recurrence: z.enum(['one_time', 'weekly']),
  day: z.string(),
  weekday: z.string(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Write a time like 09:30'),
  duration: z.string(),
  monitor: z.string(),
  reason: z.string().trim().max(1000, 'Use at most 1000 characters'),
})

export type WindowValues = z.infer<typeof windowSchema>

export const RECURRENCES = [
  { value: 'one_time', label: 'Once' },
  { value: 'weekly', label: 'Every week' },
] as const

export const WEEKDAY_OPTIONS = WEEKDAYS.map((label, index) => ({ value: `${index}`, label }))

export const DURATION_OPTIONS = DURATIONS.map((minutes) => ({
  value: `${minutes}`,
  label: minutes < 60 ? `${minutes} minutes` : `${minutes / 60} h`,
}))

const midnight = (instant: number) => new Date(instant).setHours(0, 0, 0, 0)

const NOON = DAY / 2

export function dayOptions(now: number) {
  const names = ['Today', 'Tomorrow']
  const noon = midnight(now) + NOON
  return Array.from({ length: PLANNING_DAYS }, (_, index) => {
    const day = midnight(noon + index * DAY)
    return { value: `${day}`, label: names[index] ?? formatWeekday(day) }
  })
}

export const emptyWindow = (now: number): WindowValues => ({
  recurrence: 'one_time',
  day: `${midnight(now)}`,
  weekday: '6',
  time: '',
  duration: '60',
  monitor: EVERY_MONITOR,
  reason: '',
})

export function toWindow(values: WindowValues): NewWindow {
  const { recurrence, day, weekday, time, duration, monitor, reason } = values
  const base = { monitor_id: monitor === EVERY_MONITOR ? null : monitor, reason: reason || null }
  if (recurrence === 'weekly') {
    return {
      ...base,
      recurrence,
      weekday: Number(weekday),
      start_time_utc: time,
      duration_minutes: Number(duration),
    }
  }
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  const start = new Date(Number(day)).setHours(hours, minutes, 0, 0)
  return {
    ...base,
    recurrence,
    start_at: new Date(start).toISOString(),
    end_at: new Date(start + Number(duration) * MINUTE).toISOString(),
  }
}
