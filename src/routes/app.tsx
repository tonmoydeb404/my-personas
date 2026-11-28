import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { PersonaSidebar } from '#/features/personas'
import { CurrentUserProvider, useRealtimeSync } from '#/data'
import { getCurrentUser } from '#/lib/appwrite'

export const Route = createFileRoute('/app')({
  // The session lives in the browser, so the guard cannot run on the server.
  ssr: false,
  beforeLoad: async () => {
    const user = await getCurrentUser()
    if (!user) throw redirect({ to: '/auth' })
    return { user }
  },
  head: () => ({ meta: [{ title: 'Chats · Personas' }] }),
  component: AppShell,
})

function AppShell() {
  const { user } = Route.useRouteContext()
  useRealtimeSync()
  return (
    <CurrentUserProvider user={user}>
      <div className="flex h-dvh overflow-hidden bg-surface pb-[env(safe-area-inset-bottom)]">
        <PersonaSidebar userName={user.name} />
        <Outlet />
      </div>
    </CurrentUserProvider>
  )
}
