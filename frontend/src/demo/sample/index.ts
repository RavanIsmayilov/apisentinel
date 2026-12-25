import type { MaintenanceWindow } from '@/features/maintenance/types'
import { DAY } from '@/shared/lib/time'
import { type DemoState, iso } from '../state'
import { addEvent, catchUp } from '../watcher'
import { BOOKING_SITE_ID, sampleWatches } from './monitors'
import { sampleChannels, sampleLog, sampleMembers } from './team'

const HOUR = DAY / 24

const sampleWindows = (now: number): MaintenanceWindow[] => {
  const tomorrow = new Date(now + DAY).setHours(23, 0, 0, 0)
  return [
    {
      id: 'database-upgrade',
      enabled: true,
      monitor_id: 'payment-callbacks',
      reason: 'Database upgrade',
      recurrence: 'one_time',
      start_at: iso(tomorrow),
      end_at: iso(tomorrow + HOUR),
    },
    {
      id: 'weekly-release',
      enabled: true,
      monitor_id: BOOKING_SITE_ID,
      reason: 'Weekly release',
      recurrence: 'weekly',
      weekday: 2,
      start_time_utc: '22:00:00',
      duration_minutes: 60,
    },
  ]
}

const NOTES = [
  'Looking at the partner connection.',
  'Their data centre lost power, waiting for them.',
  'A bad release, rolling it back.',
  'The certificate service was restarted.',
]

function addNotes({ incidents }: DemoState) {
  const past = incidents.filter(({ status }) => status === 'resolved')
  past.forEach((incident, index) => {
    const time = Date.parse(incident.opened_at) + 3 * 60_000
    incident.acknowledged_at = iso(time)
    incident.acknowledged_by_id = index % 2 ? 'tural' : 'nigar'
    addEvent(incident, 'acknowledged', time, NOTES[index % NOTES.length])
    incident.events.sort((one, other) => one.created_at.localeCompare(other.created_at))
  })
}

export function createSampleState(now: number): DemoState {
  const channels = sampleChannels()
  const state: DemoState = {
    watches: sampleWatches(
      now,
      channels.map(({ id }) => id),
    ),
    incidents: [],
    channels,
    deliveries: {},
    windows: sampleWindows(now),
    members: sampleMembers(now),
    log: sampleLog(now),
  }
  catchUp(state, now)
  addNotes(state)
  return state
}
