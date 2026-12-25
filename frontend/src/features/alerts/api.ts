import { useQuery } from '@tanstack/react-query'
import { EVERYTHING, type Page, usePages } from '@/shared/api/page'
import { inWorkspace, useWorkspaceMutation } from '@/shared/api/workspace'
import { REFRESH_MS } from '@/shared/lib/live'
import type { Channel, Delivery, NewChannel } from './types'

const PATH = '/notification-channels'

export const useChannels = () =>
  useQuery({
    queryKey: ['channels'],
    queryFn: ({ signal }) => inWorkspace<Page<Channel>>(`${PATH}?${EVERYTHING}`, { signal }),
    select: ({ items }) => items,
  })

export const useDeliveries = (channelId: string) =>
  usePages<Delivery>(['deliveries', channelId], `${PATH}/${channelId}/deliveries`, {
    refetchInterval: REFRESH_MS,
  })

export const useCreateChannel = () =>
  useWorkspaceMutation((channel: NewChannel) =>
    inWorkspace<Channel>(PATH, { method: 'POST', body: channel }),
  )

export const useToggleChannel = (channelId: string) =>
  useWorkspaceMutation((enabled: boolean) =>
    inWorkspace<Channel>(`${PATH}/${channelId}`, { method: 'PATCH', body: { enabled } }),
  )

export const useDeleteChannel = (channelId: string) =>
  useWorkspaceMutation(() => inWorkspace(`${PATH}/${channelId}`, { method: 'DELETE' }))
