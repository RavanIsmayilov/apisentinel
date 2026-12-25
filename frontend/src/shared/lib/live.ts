import { useEffect, useState } from 'react'

export const REFRESH_MS = 10_000

export function useNow(everyMs = 5_000) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(timer)
  }, [everyMs])
  return now
}
