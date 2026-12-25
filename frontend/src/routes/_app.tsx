import { createFileRoute, Navigate, Outlet, redirect } from '@tanstack/react-router'
import { DemoNotice } from '@/features/demo/demo-notice'
import { Sidebar } from '@/features/shell/sidebar'
import { readSession, useSession } from '@/shared/api/session'
import { isDemo } from '@/shared/lib/demo'

export const Route = createFileRoute('/_app')({
  beforeLoad: () => {
    if (!readSession()) throw redirect({ to: '/sign-in' })
  },
  component: AppLayout,
})

function AppLayout() {
  const session = useSession()
  if (!session) return <Navigate to="/sign-in" />
  return (
    <div className="grid min-h-dvh max-lg:grid-cols-[minmax(0,1fr)] max-lg:grid-rows-[auto_1fr] lg:grid-cols-[212px_minmax(0,1fr)]">
      <Sidebar />
      <div className="min-w-0">
        {isDemo && <DemoNotice />}
        <Outlet />
      </div>
    </div>
  )
}
