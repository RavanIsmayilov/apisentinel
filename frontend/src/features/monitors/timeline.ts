import type { MonitorTimeline, Timeline } from './types'

export const timelineOf = (timeline: Timeline | undefined, monitorId: string) =>
  timeline?.monitors.find(({ monitor_id }) => monitor_id === monitorId)

export function latestPart(timeline: Timeline, { buckets }: MonitorTimeline, count: number) {
  const skipped = Math.max(0, buckets.length - count)
  const start = Date.parse(timeline.range_start) + skipped * timeline.bucket_seconds * 1000
  return {
    timeline: { ...timeline, range_start: new Date(start).toISOString() },
    buckets: buckets.slice(skipped),
  }
}
