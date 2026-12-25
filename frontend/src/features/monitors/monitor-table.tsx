import { Link } from '@tanstack/react-router'
import { formatMs, formatUptime } from '@/shared/lib/numbers'
import { type Column, DataTable } from '@/shared/ui/data-table'
import { bySeverity, STATES, StateDot } from './monitor-state'
import { timelineOf } from './timeline'
import type { Monitor, MonitorTimeline, Timeline } from './types'
import { UptimeStrip } from './uptime-strip'

const hostOf = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '')

const responseOf = ({ current_state }: Monitor, row?: MonitorTimeline) => {
  if (current_state === 'paused' || current_state === 'unknown') return STATES[current_state].label
  if (!row?.latest) return 'No data'
  const { success, http_status_code, duration_ms } = row.latest
  return success ? formatMs(duration_ms) : (http_status_code ?? 'No answer')
}

const columnsFor = (timeline?: Timeline): Column<Monitor>[] => [
  {
    header: 'Monitor',
    className: 'md:w-64 max-md:min-w-0 max-md:flex-1',
    cell: ({ id, name, target_url, current_state }) => (
      <Link
        to="/monitors/$monitorId"
        params={{ monitorId: id }}
        className="group flex items-center gap-5"
      >
        <StateDot state={current_state} />
        <span className="min-w-0">
          <span className="block truncate font-medium text-ink underline-offset-4 group-hover:underline">
            {name}
          </span>
          <span className="block truncate text-[13px] text-muted md:max-w-52">
            {hostOf(target_url)}
          </span>
        </span>
      </Link>
    ),
  },
  {
    header: 'Last 24 hours',
    className: 'max-md:order-last max-md:mt-2 max-md:w-full',
    cell: ({ id }) => {
      const row = timelineOf(timeline, id)
      return timeline && row && <UptimeStrip timeline={timeline} buckets={row.buckets} />
    },
  },
  {
    header: 'Uptime',
    className: 'md:w-24 md:text-right text-soft max-md:hidden',
    cell: ({ id }) => formatUptime(timelineOf(timeline, id)?.uptime_percentage ?? null),
  },
  {
    header: 'Response',
    className: 'md:w-28 text-right text-soft',
    cell: (monitor) => responseOf(monitor, timelineOf(timeline, monitor.id)),
  },
]

interface MonitorTableProps {
  monitors: Monitor[]
  timeline?: Timeline
}

export const MonitorTable = ({ monitors, timeline }: MonitorTableProps) => (
  <DataTable
    label="Monitors"
    rows={monitors.toSorted(bySeverity)}
    rowKey={({ id }) => id}
    columns={columnsFor(timeline)}
  />
)
