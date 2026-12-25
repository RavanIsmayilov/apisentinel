import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

const TONES = {
  good: 'bg-up/12 text-up',
  warn: 'bg-slow/12 text-slow',
  bad: 'bg-down/14 text-down-text',
  plain: 'bg-raised text-soft',
}

export type Tone = keyof typeof TONES

export const Badge = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span
    className={cn(
      'inline-block rounded-full px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap',
      TONES[tone],
    )}
  >
    {children}
  </span>
)
