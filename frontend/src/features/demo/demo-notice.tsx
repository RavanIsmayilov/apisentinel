import { useNotify } from '@/shared/ui/toaster'
import { useDemoServer, useSwitchServer } from './api'

const REPOSITORY = 'https://github.com/RavanIsmayilov/apisentinel'

const linkClass = 'font-medium text-link underline underline-offset-4 hover:text-ink'

function ServerControl() {
  const notify = useNotify()
  const { data: server } = useDemoServer()
  const switchServer = useSwitchServer()
  if (!server) return null
  const report = () =>
    notify.success(
      server.stopped
        ? `The server of ${server.name} runs again. The next checks notice it.`
        : `The server of ${server.name} is stopped. The next checks notice it.`,
    )
  return (
    <button
      type="button"
      disabled={switchServer.isPending}
      onClick={() => switchServer.mutate(!server.stopped, { onSuccess: report })}
      className={linkClass}
    >
      {server.stopped ? `Start the ${server.name} server` : `Stop the ${server.name} server`}
    </button>
  )
}

export const DemoNotice = () => (
  <aside
    aria-label="About this demo"
    className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-b border-rule bg-card px-4 py-2.5 text-center text-sm"
  >
    <span>Sample company, simulated in your browser.</span>
    <ServerControl />
    <a href={REPOSITORY} className={linkClass}>
      Run the real one
    </a>
  </aside>
)
