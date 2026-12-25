import { useQueries, useQuery } from '@tanstack/react-query'
import { EVERYTHING, type Page, usePages } from '@/shared/api/page'
import { inWorkspace, useWorkspaceMutation } from '@/shared/api/workspace'
import { REFRESH_MS } from '@/shared/lib/live'
import type { Incident, IncidentStatus } from './types'

const UNRESOLVED: IncidentStatus[] = ['open', 'acknowledged']

export const useUnresolvedIncidents = () =>
  useQueries({
    queries: UNRESOLVED.map((status) => ({
      queryKey: ['incidents', 'unresolved', status],
      refetchInterval: REFRESH_MS,
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        inWorkspace<Page<Incident>>(`/incidents?status=${status}&${EVERYTHING}`, { signal }),
    })),
    combine: (results) => results.flatMap(({ data }) => data?.items ?? []),
  })

export const useOpenIncidentCount = () => useUnresolvedIncidents().length

export const useIncidents = (status?: IncidentStatus, monitorId?: string) =>
  usePages<Incident>(['incidents'], '/incidents', {
    refetchInterval: REFRESH_MS,
    filter: { ...(status && { status }), ...(monitorId && { monitor_id: monitorId }) },
  })

export const useIncident = (incidentId: string) =>
  useQuery({
    queryKey: ['incidents', incidentId],
    refetchInterval: REFRESH_MS,
    queryFn: ({ signal }) => inWorkspace<Incident>(`/incidents/${incidentId}`, { signal }),
  })

export const useAcknowledge = (incidentId: string) =>
  useWorkspaceMutation((note: string) =>
    inWorkspace<Incident>(`/incidents/${incidentId}/acknowledge`, {
      method: 'POST',
      body: { note: note || null },
    }),
  )

export const useResolve = (incidentId: string) =>
  useWorkspaceMutation((resolution_summary: string) =>
    inWorkspace<Incident>(`/incidents/${incidentId}/resolve`, {
      method: 'POST',
      body: { resolution_summary },
    }),
  )
