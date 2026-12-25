interface WindowBase {
  monitor_id: string | null
  reason: string | null
}

interface OneTime {
  recurrence: 'one_time'
  start_at: string
  end_at: string
}

interface Weekly {
  recurrence: 'weekly'
  weekday: number
  start_time_utc: string
  duration_minutes: number
}

export type NewWindow = WindowBase & (OneTime | Weekly)

export type MaintenanceWindow = NewWindow & { id: string; enabled: boolean }
