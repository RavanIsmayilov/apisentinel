import type { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  children: ReactNode
  action?: ReactNode
}

export const EmptyState = ({ title, children, action }: EmptyStateProps) => (
  <div className="grid justify-items-start gap-1.5 py-4">
    <h2 className="text-lg">{title}</h2>
    <p className="max-w-lg">{children}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
)
