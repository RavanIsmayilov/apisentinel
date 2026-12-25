const ACTIONS: Record<string, string> = {
  'workspace.created': 'Created the team',
  'workspace.updated': 'Renamed the team',
  'monitor.created': 'Added a monitor',
  'monitor.updated': 'Changed a monitor',
  'monitor.deleted': 'Deleted a monitor',
  'monitor.manual_check_triggered': 'Ran a check',
  'incident.acknowledged': 'Acknowledged an incident',
  'incident.resolved': 'Resolved an incident',
  'maintenance_window.created': 'Planned maintenance',
  'maintenance_window.updated': 'Changed maintenance',
  'maintenance_window.deleted': 'Deleted maintenance',
  'notification_channel.created': 'Added a channel',
  'notification_channel.updated': 'Changed a channel',
  'notification_channel.deleted': 'Deleted a channel',
  'member.invited': 'Added a person to the team',
  'member.role_updated': 'Changed the role of a person',
  'member.removed': 'Removed a person from the team',
}

export const describeAction = (action: string) => ACTIONS[action] ?? action.replace(/[._]/g, ' ')
