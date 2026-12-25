import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { useOpenIncidentCount } from '@/features/incidents/api'
import { useWorkspace } from '@/shared/api/session'
import { cn } from '@/shared/lib/cn'
import { countOf } from '@/shared/lib/words'
import { isInSection, navigationFor } from './navigation'

function OpenIncidents() {
  const count = useOpenIncidentCount()
  if (!count) return null
  return (
    <span className="text-down-text">
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">, {countOf(count, 'open incident')}</span>
    </span>
  )
}

export function NavLinks() {
  const { role } = useWorkspace()
  const { pathname } = useLocation()
  const list = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!pathname) return
    const active = list.current?.querySelector('[data-active]')
    active?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [pathname])

  return (
    <nav
      ref={list}
      aria-label="Main"
      className="flex gap-0.5 overflow-x-auto [scrollbar-width:none] max-lg:-mx-4 max-lg:px-4 lg:flex-col"
    >
      {navigationFor(role).map(({ to, label }) => {
        const active = isInSection(to, pathname)
        return (
          <Link
            key={label}
            to={to}
            data-active={active || undefined}
            className={cn(
              'flex items-center justify-between gap-2 rounded-lg px-3 py-2 whitespace-nowrap transition-colors hover:text-ink',
              active && 'bg-raised text-ink',
            )}
          >
            {label}
            {to === '/incidents' && <OpenIncidents />}
          </Link>
        )
      })}
    </nav>
  )
}
