import { Badge, type Tone } from '@/shared/ui/badge'
import type { IncidentStatus } from './types'

const STATUSES: Record<IncidentStatus, { label: string; tone: Tone }> = {
  open: { label: 'Open', tone: 'bad' },
  acknowledged: { label: 'Acknowledged', tone: 'warn' },
  resolved: { label: 'Resolved', tone: 'plain' },
}

export const statusLabel = (status: IncidentStatus) => STATUSES[status].label

export const IncidentStatusBadge = ({ status }: { status: IncidentStatus }) => (
  <Badge tone={STATUSES[status].tone}>{STATUSES[status].label}</Badge>
)
