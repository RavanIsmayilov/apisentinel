import type { TimelineBucket } from './types'

export type BucketState = 'down' | 'slow' | 'planned' | 'up' | 'empty'

export function bucketState({ checks, failed, slow, maintenance }: TimelineBucket): BucketState {
  if (failed > 0) return 'down'
  if (slow > 0) return 'slow'
  if (maintenance > 0) return 'planned'
  return checks > 0 ? 'up' : 'empty'
}

export const BUCKET_LABELS: Record<BucketState, string> = {
  down: 'Down',
  slow: 'Slow',
  planned: 'Maintenance',
  up: 'Up',
  empty: 'Not checked',
}

export const BUCKET_COLORS: Record<BucketState, string> = {
  down: 'bg-down',
  slow: 'bg-slow',
  planned: 'bg-planned',
  up: 'bg-up-bar',
  empty: 'bg-empty',
}

export function describeBuckets(buckets: TimelineBucket[]) {
  const count = (state: BucketState) =>
    buckets.filter((bucket) => bucketState(bucket) === state).length
  return `${count('up')} of ${buckets.length} periods up, ${count('slow')} slow, ${count('down')} down`
}
