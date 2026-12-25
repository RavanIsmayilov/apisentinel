import type { ReactNode } from 'react'
import { UptimeBars } from '@/features/monitors/uptime-bars'
import { Logo } from '@/shared/ui/logo'
import { SAMPLE_ROWS } from './sample-rows'

interface AuthLayoutProps {
  title: string
  children: ReactNode
  footer: ReactNode
}

export const AuthLayout = ({ title, children, footer }: AuthLayoutProps) => (
  <main className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <div className="flex flex-col px-5 py-7 sm:px-10">
      <Logo />
      <div className="mx-auto my-auto w-full max-w-sm py-10">
        <h1 className="text-[34px] leading-tight tracking-[-0.015em]">{title}</h1>
        <div className="mt-7">{children}</div>
        <p className="mt-6">{footer}</p>
      </div>
    </div>
    <div
      aria-hidden="true"
      className="grid content-center gap-9 border-l border-rule bg-card px-14 max-lg:hidden"
    >
      {SAMPLE_ROWS.map(({ name, buckets }) => (
        <div key={name} className="grid gap-3">
          <span className="font-medium text-soft">{name}</span>
          <UptimeBars buckets={buckets} className="h-9" />
        </div>
      ))}
    </div>
  </main>
)
