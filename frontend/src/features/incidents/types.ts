export const INCIDENT_STATUSES = ['open', 'acknowledged', 'resolved'] as const

export type IncidentStatus = (typeof INCIDENT_STATUSES)[number]

export type IncidentEventType =
  | 'opened'
  | 'state_changed'
  | 'acknowledged'
  | 'recovery_detected'
  | 'resolved'
  | 'notification_attempted'
  | 'reopened'

export interface IncidentEvent {
  id: string
  event_type: IncidentEventType
  message: string | null
  created_at: string
}

export interface Incident {
  id: string
  monitor_id: string
  status: IncidentStatus
  opened_at: string
  acknowledged_at: string | null
  resolved_at: string | null
  acknowledged_by_id: string | null
  resolution_summary: string | null
  duration_seconds: number | null
  events: IncidentEvent[]
}
