const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const full = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
const weekday = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})
const exact = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

type Instant = string | number

export const formatTime = (instant: Instant) => time.format(new Date(instant))
export const formatDay = (instant: Instant) => day.format(new Date(instant))
export const formatWeekday = (instant: Instant) => weekday.format(new Date(instant))
export const formatDateTime = (instant: Instant) => full.format(new Date(instant))
export const formatExact = (instant: Instant) => exact.format(new Date(instant))

const SECOND = 1_000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

const UNITS = [
  { size: DAY, name: 'd' },
  { size: HOUR, name: 'h' },
  { size: MINUTE, name: 'min' },
]

export function formatDuration(milliseconds: number) {
  if (milliseconds < MINUTE) return `${Math.max(0, Math.round(milliseconds / SECOND))} s`
  const index = UNITS.findIndex(({ size }) => milliseconds >= size)
  const parts = UNITS.slice(index, index + 2).reduce<{ rest: number; words: string[] }>(
    ({ rest, words }, { size, name }) => {
      const count = Math.floor(rest / size)
      return { rest: rest % size, words: count ? [...words, `${count} ${name}`] : words }
    },
    { rest: milliseconds, words: [] },
  )
  return parts.words.join(' ')
}

export const formatInterval = (seconds: number) => formatDuration(seconds * SECOND)
