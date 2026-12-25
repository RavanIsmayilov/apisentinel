export type MonitorState = 'unknown' | 'up' | 'degraded' | 'down' | 'paused' | 'maintenance'

export type HttpMethod = 'GET' | 'HEAD' | 'POST'

export interface Monitor {
  id: string
  name: string
  target_url: string
  http_method: HttpMethod
  interval_seconds: number
  timeout_seconds: number
  expected_status_codes: number[]
  max_response_time_ms: number
  body_assertion_substring: string | null
  enabled: boolean
  incident_confirmation_threshold: number
  current_state: MonitorState
  notification_channel_ids: string[]
  created_at: string
}

export type MonitorDraft = Omit<Monitor, 'id' | 'enabled' | 'current_state' | 'created_at'>

export type FailureCategory =
  | 'dns_failure'
  | 'connection_failure'
  | 'tls_failure'
  | 'timeout'
  | 'unexpected_status'
  | 'response_too_slow'
  | 'content_assertion_failure'
  | 'invalid_response'
  | 'internal_check_failure'

export interface Check {
  id: string
  started_at: string
  duration_ms: number
  http_status_code: number | null
  success: boolean
  failure_category: FailureCategory | null
  during_maintenance: boolean
}

export interface TimelineBucket {
  checks: number
  failed: number
  slow: number
  maintenance: number
  average_ms: number | null
}

export interface MonitorTimeline {
  monitor_id: string
  uptime_percentage: number | null
  latest: Pick<Check, 'started_at' | 'duration_ms' | 'http_status_code' | 'success'> | null
  buckets: TimelineBucket[]
}

export interface Timeline {
  range_start: string
  range_end: string
  bucket_seconds: number
  monitors: MonitorTimeline[]
}

export interface MonitorStatistics {
  uptime_percentage: number
  average_response_time_ms: number | null
  percentiles: { p50_ms: number | null; p95_ms: number | null; p99_ms: number | null }
  successful_checks: number
  failed_checks: number
  incident_count: number
}
