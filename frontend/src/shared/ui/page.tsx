import type { ReactNode } from 'react'

interface PageProps {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
}

export const Page = ({ title, description, actions, children }: PageProps) => (
  <main className="mx-auto grid w-full max-w-310 min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5 px-4 pt-6 pb-16 sm:px-9 sm:pt-8">
    <header className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight tracking-[-0.01em] break-words">{title}</h1>
        {description && <div className="mt-1.5 max-w-2xl">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
    {children}
  </main>
)
