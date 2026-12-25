import { Link } from '@tanstack/react-router'
import { useNow } from '@/shared/lib/live'
import { formatDateTime } from '@/shared/lib/time'
import { type Column, DataTable } from '@/shared/ui/data-table'
import { durationOf } from './duration'
import { IncidentStatusBadge } from './incident-status'
import type { Incident } from './types'

interface IncidentTableProps {
  incidents: Incident[]
  nameOf?: (monitorId: string) => string
}

const columnsFor = (now: number, nameOf: IncidentTableProps['nameOf']): Column<Incident>[] => [
  {
    header: nameOf ? 'Monitor' : 'Started',
    className: 'md:w-64',
    cell: ({ id, monitor_id, opened_at }) => (
      <Link
        to="/incidents/$incidentId"
        params={{ incidentId: id }}
        className="font-medium text-ink underline-offset-4 hover:underline"
      >
        {nameOf ? nameOf(monitor_id) : formatDateTime(opened_at)}
      </Link>
    ),
  },
  {
    header: 'Status',
    className: 'max-md:ml-auto',
    cell: ({ status }) => <IncidentStatusBadge status={status} />,
  },
  ...(nameOf
    ? [
        {
          header: 'Started',
          className: 'max-md:order-last max-md:w-full',
          cell: ({ opened_at }: Incident) => formatDateTime(opened_at),
        },
      ]
    : []),
  {
    header: 'Lasted',
    className: 'text-right text-soft max-md:min-w-16',
    cell: (incident) => durationOf(incident, now),
  },
]

export const IncidentTable = ({ incidents, nameOf }: IncidentTableProps) => (
  <DataTable
    label="Incidents"
    rows={incidents}
    rowKey={({ id }) => id}
    columns={columnsFor(useNow(), nameOf)}
  />
)
