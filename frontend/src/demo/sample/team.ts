import type { Channel } from '@/features/alerts/types'
import type { Member } from '@/features/team/types'
import type { Role } from '@/shared/api/session'
import { DAY } from '@/shared/lib/time'
import { iso, type LogEntry, newId } from '../state'

export const DEMO_USER_ID = 'leyla'

const PEOPLE: [id: string, name: string, role: Role][] = [
  [DEMO_USER_ID, 'Leyla Mammadova', 'owner'],
  ['tural', 'Tural Aliyev', 'admin'],
  ['nigar', 'Nigar Hasanova', 'editor'],
  ['murad', 'Murad Guliyev', 'viewer'],
]

export const sampleMembers = (now: number): Member[] =>
  PEOPLE.map(([id, full_name, role]) => ({
    id: `member-${id}`,
    user_id: id,
    full_name,
    role,
    email: `${id}@silkroad.example`,
    created_at: iso(now - 40 * DAY),
  }))

export const sampleChannels = (): Channel[] => [
  { id: 'ops', name: '#ops', webhook_url: 'https://chat.example/hooks/ops', enabled: true },
  {
    id: 'on-call',
    name: 'On-call phone',
    webhook_url: 'https://pager.example/v1/alerts',
    enabled: true,
  },
]

const HISTORY: [days: number, actor: string, action: string, type: string, id?: string][] = [
  [0.7, 'tural', 'maintenance_window.created', 'maintenance_window'],
  [2.1, 'nigar', 'monitor.updated', 'monitor', 'flight-search'],
  [5.3, 'nigar', 'monitor.manual_check_triggered', 'monitor', 'hotel-partners'],
  [11.4, DEMO_USER_ID, 'member.invited', 'member'],
  [18.2, 'tural', 'notification_channel.created', 'notification_channel'],
  [29.6, 'tural', 'monitor.created', 'monitor', 'payment-callbacks'],
]

export const sampleLog = (now: number): LogEntry[] =>
  HISTORY.map(([days, actor_id, action, entity_type, entity_id = null]) => ({
    id: newId(),
    actor_id,
    action,
    entity_type,
    entity_id,
    created_at: iso(now - days * DAY),
  }))
