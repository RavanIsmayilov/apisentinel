export interface Channel {
  id: string
  name: string
  webhook_url: string
  enabled: boolean
}

export interface NewChannel {
  name: string
  webhook_url: string
  secret: string
}

export type AlertEvent =
  | 'monitor_down'
  | 'monitor_degraded'
  | 'monitor_recovered'
  | 'incident_acknowledged'
  | 'incident_resolved'

export type DeliveryStatus = 'pending' | 'succeeded' | 'failed' | 'exhausted'

export interface Delivery {
  id: string
  event_type: AlertEvent
  status: DeliveryStatus
  attempt_count: number
  last_attempted_at: string | null
  last_response_status: number | null
  last_error: string | null
}
