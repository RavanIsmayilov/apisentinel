import { useMonitorNames } from '@/features/monitors/api'
import { useCan } from '@/shared/api/session'
import { useNow } from '@/shared/lib/live'
import { Badge, type Tone } from '@/shared/ui/badge'
import { type Column, DataTable } from '@/shared/ui/data-table'
import { describeSchedule, phaseOf, type WindowPhase } from './schedule'
import type { MaintenanceWindow } from './types'
import { DeleteWindow, WindowSwitch } from './window-controls'

const PHASES: Record<WindowPhase, { label: string; tone: Tone }> = {
  active: { label: 'Now', tone: 'warn' },
  planned: { label: 'Planned', tone: 'good' },
  over: { label: 'Over', tone: 'plain' },
  off: { label: 'Off', tone: 'plain' },
}

const titleOf = ({ reason }: MaintenanceWindow) => reason ?? 'Maintenance'

interface TableContext {
  now: number
  canEdit: boolean
  nameOf: (monitorId: string) => string
}

const columnsFor = ({ now, canEdit, nameOf }: TableContext): Column<MaintenanceWindow>[] => [
  {
    header: 'Maintenance',
    className: 'max-md:w-full',
    cell: (window) => (
      <>
        <span className="block font-medium text-ink">{titleOf(window)}</span>
        <span className="block text-[13px] text-muted">{describeSchedule(window)}</span>
      </>
    ),
  },
  {
    header: 'Monitor',
    className: 'max-md:w-full',
    cell: ({ monitor_id }) => (monitor_id ? nameOf(monitor_id) : 'All monitors'),
  },
  {
    header: 'Status',
    className: 'md:w-28',
    cell: (window) => {
      const { label, tone } = PHASES[phaseOf(window, now)]
      return <Badge tone={tone}>{label}</Badge>
    },
  },
  {
    header: 'On',
    className: 'md:w-28 max-md:ml-auto',
    cell: (window) => (
      <div className="flex items-center gap-3">
        <WindowSwitch window={window} name={titleOf(window)} canEdit={canEdit} />
        {canEdit && <DeleteWindow window={window} name={titleOf(window)} />}
      </div>
    ),
  },
]

export function WindowTable({ windows }: { windows: MaintenanceWindow[] }) {
  const context = { now: useNow(), canEdit: useCan('editor'), nameOf: useMonitorNames() }
  return (
    <DataTable
      label="Maintenance"
      rows={windows}
      rowKey={({ id }) => id}
      columns={columnsFor(context)}
    />
  )
}
