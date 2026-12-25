export const formatUptime = (percentage: number | null) => {
  if (percentage === null) return 'No data'
  if (percentage === 100) return '100%'
  return `${(Math.floor(percentage * 100) / 100).toFixed(2)}%`
}

export const formatMs = (milliseconds: number | null) => {
  if (milliseconds === null) return 'No data'
  return milliseconds < 10_000
    ? `${Math.round(milliseconds).toLocaleString('en')} ms`
    : `${(milliseconds / 1000).toFixed(1)} s`
}
