import { createFileRoute } from '@tanstack/react-router'
import { IncidentPage } from '@/features/incidents/incident-page'

export const Route = createFileRoute('/_app/incidents/$incidentId')({ component: IncidentRoute })

function IncidentRoute() {
  const { incidentId } = Route.useParams()
  return <IncidentPage key={incidentId} incidentId={incidentId} />
}
