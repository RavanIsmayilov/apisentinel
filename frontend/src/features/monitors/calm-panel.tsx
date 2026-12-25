import { Link } from '@tanstack/react-router'
import { useIncidents } from '@/features/incidents/api'
import { useNow } from '@/shared/lib/live'
import { formatDuration } from '@/shared/lib/time'
import { Card } from '@/shared/ui/card'
import { useMonitorNames } from './api'
import { StateLabel } from './monitor-state'

export function CalmPanel() {
  const now = useNow()
  const nameOf = useMonitorNames()
  const { data } = useIncidents('resolved')
  const [last] = data?.rows ?? []
  return (
    <Card>
      <StateLabel state="up" />
      <h2 className="mt-2.5 text-[26px] leading-tight">Everything answers</h2>
      {last?.resolved_at && (
        <p className="mt-2 text-soft">
          The last incident ended {formatDuration(now - Date.parse(last.resolved_at))} ago:{' '}
          <Link
            to="/incidents/$incidentId"
            params={{ incidentId: last.id }}
            className="text-link underline underline-offset-4"
          >
            {nameOf(last.monitor_id)}
          </Link>
        </p>
      )}
    </Card>
  )
}
