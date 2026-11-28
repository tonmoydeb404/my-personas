import { Outlet, createFileRoute } from '@tanstack/react-router'
import { PersonaSidebar } from '#/components/persona-sidebar'

export const Route = createFileRoute('/app')({
  head: () => ({ meta: [{ title: 'Chats · Personas' }] }),
  component: AppShell,
})

function AppShell() {
  return (
    <div className="flex h-dvh overflow-hidden bg-surface pb-[env(safe-area-inset-bottom)]">
      <PersonaSidebar />
      <Outlet />
    </div>
  )
}
