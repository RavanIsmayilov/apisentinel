import { cn } from '@/shared/lib/cn'
import type { MonitorState } from './types'

interface StateStyle {
  label: string
  dot: string
  text: string
}

export const STATES: Record<MonitorState, StateStyle> = {
  down: { label: 'Down', dot: 'bg-down', text: 'text-down-text' },
  degraded: { label: 'Slow', dot: 'bg-slow', text: 'text-slow' },
  up: { label: 'Up', dot: 'bg-up', text: 'text-up' },
  maintenance: { label: 'In maintenance', dot: 'bg-planned', text: 'text-soft' },
  paused: { label: 'Paused', dot: 'bg-muted', text: 'text-muted' },
  unknown: { label: 'Waiting for the first check', dot: 'bg-muted', text: 'text-muted' },
}

const SEVERITY = Object.keys(STATES) as MonitorState[]

export const bySeverity = (
  one: { current_state: MonitorState },
  other: { current_state: MonitorState },
) => SEVERITY.indexOf(one.current_state) - SEVERITY.indexOf(other.current_state)

export const StateDot = ({ state }: { state: MonitorState }) => (
  <span
    role="img"
    aria-label={STATES[state].label}
    className={cn('size-2.5 shrink-0 rounded-full', STATES[state].dot)}
  />
)

export const StateLabel = ({ state, suffix = '' }: { state: MonitorState; suffix?: string }) => (
  <span className={cn('flex items-center gap-2.5 font-medium', STATES[state].text)}>
    <span aria-hidden="true" className={cn('size-2.5 rounded-full', STATES[state].dot)} />
    {STATES[state].label}
    {suffix}
  </span>
)
