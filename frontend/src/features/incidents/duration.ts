import { formatDuration } from '@/shared/lib/time'
import type { Incident } from './types'

export const durationOf = ({ opened_at, resolved_at }: Incident, now: number) =>
  formatDuration((resolved_at ? Date.parse(resolved_at) : now) - Date.parse(opened_at))
