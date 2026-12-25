import type { Channel, Delivery } from '@/features/alerts/types'
import type { Incident } from '@/features/incidents/types'
import type { MaintenanceWindow } from '@/features/maintenance/types'
import type { Monitor } from '@/features/monitors/types'
import type { Member } from '@/features/team/types'
import type { Service } from './service'

export interface Watch {
  monitor: Monitor
  service: Service
  since: number
  checkedUntil: number
  manualChecks: number[]
  pauses: { start: number; end: number }[]
  failures: number
  successes: number
}

export interface LogEntry {
  id: string
  actor_id: string
  action: string
  entity_type: string
  entity_id: string | null
  created_at: string
}

export interface DemoState {
  watches: Watch[]
  incidents: Incident[]
  channels: Channel[]
  deliveries: Record<string, Delivery[]>
  windows: MaintenanceWindow[]
  members: Member[]
  log: LogEntry[]
}

export const iso = (time: number) => new Date(time).toISOString()

export const newId = () => crypto.randomUUID()
