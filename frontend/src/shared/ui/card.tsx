import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

interface CardProps {
  title?: string
  actions?: ReactNode
  className?: string
  children: ReactNode
}

export const Card = ({ title, actions, className, children }: CardProps) => (
  <section className={cn('min-w-0 rounded-card border border-rule bg-card p-4 sm:p-6', className)}>
    {title && (
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">{title}</h2>
        {actions}
      </header>
    )}
    {children}
  </section>
)
