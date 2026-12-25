import { formatInterval } from '@/shared/lib/time'

const INTERVALS = [30, 60, 300, 900, 3600]

export const intervalOptions = (current: number) =>
  [...new Set([...INTERVALS, current])]
    .sort((one, other) => one - other)
    .map((seconds) => ({ value: `${seconds}`, label: `Every ${formatInterval(seconds)}` }))
