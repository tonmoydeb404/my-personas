import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { TooltipProvider } from '#/components'
import { OnboardingDialog } from '#/features/onboarding'
import { PersonaSidebar } from '#/features/personas'
import { CurrentUserProvider, useProfile, useRealtimeSync, VaultProvider } from '#/data'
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
  return (
    <CurrentUserProvider user={user}>
      <VaultProvider>
        <AppFrame />
      </VaultProvider>
    </CurrentUserProvider>
  )
}

/** The signed-in layout. Lives inside the providers so it can read the profile and vault. */
function AppFrame() {
  const { user } = Route.useRouteContext()
  const { data: profile } = useProfile()
  useRealtimeSync()
  return (
    <TooltipProvider>
      <div className="flex h-dvh overflow-hidden bg-background pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
        <PersonaSidebar userName={profile?.displayName || user.name} />
        <Outlet />
        <OnboardingDialog />
      </div>
    </TooltipProvider>
  )
}
