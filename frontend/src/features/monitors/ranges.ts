export const RANGE_OPTIONS = [
  { value: 'last_hour', label: '1 hour', title: 'Last hour', buckets: 60 },
  { value: 'last_24_hours', label: '24 hours', title: 'Last 24 hours', buckets: 96 },
  { value: 'last_7_days', label: '7 days', title: 'Last 7 days', buckets: 84 },
  { value: 'last_30_days', label: '30 days', title: 'Last 30 days', buckets: 90 },
] as const

export type Range = (typeof RANGE_OPTIONS)[number]['value']

export const isRange = (value: unknown): value is Range =>
  RANGE_OPTIONS.some((option) => option.value === value)

export const rangeOf = (range: Range) =>
  RANGE_OPTIONS.find(({ value }) => value === range) ?? RANGE_OPTIONS[1]
