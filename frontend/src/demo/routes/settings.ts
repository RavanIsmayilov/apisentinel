import type { Channel, NewChannel } from '@/features/alerts/types'
import type { NewWindow } from '@/features/maintenance/types'
import { type DemoRequest, find, pageOf, type Routes, record, removeFrom } from '../request'
import { newId } from '../state'

const channelOf = (request: DemoRequest) =>
  find(request.state.channels, request, 'notification channel')

const windowOf = (request: DemoRequest) =>
  find(request.state.windows, request, 'maintenance window')

function removeChannel(request: DemoRequest) {
  const channel = channelOf(request)
  removeFrom(request.state.channels, channel)
  for (const { monitor } of request.state.watches) {
    monitor.notification_channel_ids = monitor.notification_channel_ids.filter(
      (id) => id !== channel.id,
    )
  }
  record(request, 'notification_channel.deleted')
}

export const settingsRoutes: Routes = {
  'GET /notification-channels': ({ state, query }) => pageOf(state.channels, query),
  'POST /notification-channels': (request) => {
    const { name, webhook_url } = request.body as NewChannel
    const channel: Channel = { id: newId(), name, webhook_url, enabled: true }
    request.state.channels.unshift(channel)
    record(request, 'notification_channel.created')
    return channel
  },
  'PATCH /notification-channels/:id': (request) => {
    record(request, 'notification_channel.updated')
    return Object.assign(channelOf(request), request.body)
  },
  'DELETE /notification-channels/:id': removeChannel,
  'GET /notification-channels/:id/deliveries': (request) =>
    pageOf(request.state.deliveries[channelOf(request).id] ?? [], request.query),
  'GET /maintenance-windows': ({ state, query }) => pageOf(state.windows, query),
  'POST /maintenance-windows': (request) => {
    const window = { ...(request.body as NewWindow), id: newId(), enabled: true }
    request.state.windows.unshift(window)
    record(request, 'maintenance_window.created')
    return window
  },
  'PATCH /maintenance-windows/:id': (request) => {
    record(request, 'maintenance_window.updated')
    return Object.assign(windowOf(request), request.body)
  },
  'DELETE /maintenance-windows/:id': (request) => {
    removeFrom(request.state.windows, windowOf(request))
    record(request, 'maintenance_window.deleted')
  },
}
