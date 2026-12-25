import { cn } from '@/shared/lib/cn'

const BARS = ['bg-up', 'bg-up', 'bg-down']

export const Logo = () => (
  <span className="flex items-center gap-2.5 text-[17px] font-semibold text-ink">
    <span aria-hidden="true" className="flex gap-[3px]">
      {BARS.map((color, index) => (
        <span key={`${index}-${color}`} className={cn('h-4 w-1 rounded-full', color)} />
      ))}
    </span>
    APISentinel
  </span>
)
