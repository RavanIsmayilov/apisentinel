import { type PointerEvent, useState } from 'react'

export function useBucketPointer(count: number) {
  const [index, setIndex] = useState<number | null>(null)
  return {
    index: index !== null && index < count ? index : null,
    handlers: {
      onPointerMove: ({ currentTarget, clientX }: PointerEvent<HTMLElement>) => {
        const { left, width } = currentTarget.getBoundingClientRect()
        const position = Math.floor(((clientX - left) / width) * count)
        setIndex(Math.min(count - 1, Math.max(0, position)))
      },
      onPointerLeave: () => setIndex(null),
    },
  }
}
