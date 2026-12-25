import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { EVERYTHING, type Page, usePages } from '@/shared/api/page'
import { inWorkspace, useWorkspaceMutation } from '@/shared/api/workspace'
import { REFRESH_MS } from '@/shared/lib/live'
import { type Range, rangeOf } from './ranges'
import type { Check, Monitor, MonitorDraft, MonitorStatistics, Timeline } from './types'

export const useMonitors = () =>
  useQuery({
    queryKey: ['monitors'],
    refetchInterval: REFRESH_MS,
    queryFn: ({ signal }) => inWorkspace<Page<Monitor>>(`/monitors?${EVERYTHING}`, { signal }),
    select: ({ items }) => items,
  })

export function useMonitorNames() {
  const { data } = useMonitors()
  return useMemo(() => {
    const names = new Map(data?.map(({ id, name }) => [id, name]))
    return (id: string) => names.get(id) ?? 'Deleted monitor'
  }, [data])
}

export const useMonitor = (monitorId: string) =>
  useQuery({
    queryKey: ['monitors', monitorId],
    refetchInterval: REFRESH_MS,
    queryFn: ({ signal }) => inWorkspace<Monitor>(`/monitors/${monitorId}`, { signal }),
  })

export const useTimeline = (range: Range = 'last_24_hours', monitorId?: string) =>
  useQuery({
    queryKey: ['timeline', range, monitorId],
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => {
      const query = new URLSearchParams({ range, buckets: `${rangeOf(range).buckets}` })
      if (monitorId) query.set('monitor_id', monitorId)
      return inWorkspace<Timeline>(`/statistics/timeline?${query}`, { signal })
    },
  })

export const useStatistics = (monitorId: string, range: Range) =>
  useQuery({
    queryKey: ['statistics', monitorId, range],
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      inWorkspace<MonitorStatistics>(`/statistics/monitors/${monitorId}?range=${range}`, {
        signal,
      }),
  })

export const useChecks = (monitorId: string) =>
  usePages<Check>(['checks', monitorId], `/monitors/${monitorId}/checks`, {
    refetchInterval: REFRESH_MS,
  })

export const useCreateMonitor = () =>
  useWorkspaceMutation((draft: MonitorDraft) =>
    inWorkspace<Monitor>('/monitors', { method: 'POST', body: draft }),
  )

export const useUpdateMonitor = (monitorId: string) =>
  useWorkspaceMutation((changes: Partial<MonitorDraft & Pick<Monitor, 'enabled'>>) =>
    inWorkspace<Monitor>(`/monitors/${monitorId}`, { method: 'PATCH', body: changes }),
  )

export const useDeleteMonitor = (monitorId: string) =>
  useWorkspaceMutation(() => inWorkspace(`/monitors/${monitorId}`, { method: 'DELETE' }))

export const useRunCheck = (monitorId: string) =>
  useWorkspaceMutation(() =>
    inWorkspace<Check>(`/monitors/${monitorId}/checks/run`, { method: 'POST' }),
  )
