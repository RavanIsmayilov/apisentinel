import type { Tone } from '@/shared/ui/badge'
import type { IncidentEvent, IncidentEventType } from './types'

interface EventStyle {
  title: string
  tone: Tone
  hidesMessage?: boolean
}

const EVENTS: Record<IncidentEventType, EventStyle> = {
  opened: { title: 'The monitor went down', tone: 'bad', hidesMessage: true },
  reopened: { title: 'The monitor went down again', tone: 'bad', hidesMessage: true },
  state_changed: { title: 'The state changed', tone: 'plain' },
  acknowledged: { title: 'Acknowledged', tone: 'warn' },
  recovery_detected: { title: 'The monitor answers again', tone: 'good', hidesMessage: true },
  resolved: { title: 'Resolved', tone: 'good' },
  notification_attempted: { title: 'Alert sent', tone: 'plain' },
}

const AUTOMATIC = 'incident automatically resolved'

export function describeEvent({ event_type, message }: IncidentEvent, acknowledgedBy?: string) {
  const { title, tone, hidesMessage } = EVENTS[event_type]
  const isAcknowledgement = event_type === 'acknowledged' && acknowledgedBy
  return {
    tone,
    title: isAcknowledgement ? `${acknowledgedBy} acknowledged it` : title,
    detail: hidesMessage || message === AUTOMATIC ? null : message,
  }
}
