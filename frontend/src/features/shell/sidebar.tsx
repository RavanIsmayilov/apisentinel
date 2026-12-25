import { Link } from '@tanstack/react-router'
import { Logo } from '@/shared/ui/logo'
import { NavLinks } from './nav-links'
import { WorkspaceMenu } from './workspace-menu'

export const Sidebar = () => (
  <header className="border-rule max-lg:border-b max-lg:px-4 max-lg:pt-3 max-lg:pb-2 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:px-4 lg:py-6">
    <div className="flex items-center justify-between gap-4 max-lg:mb-2 lg:mb-6 lg:px-3">
      <Link to="/" aria-label="APISentinel">
        <Logo />
      </Link>
      <div className="min-w-0 lg:hidden">
        <WorkspaceMenu side="bottom" />
      </div>
    </div>
    <NavLinks />
    <div className="mt-auto max-lg:hidden">
      <WorkspaceMenu side="top" />
    </div>
  </header>
)
