import { cn } from 'cn'
import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { TooltipProvider } from '#/components'
import { OnboardingDialog } from '#/features/onboarding'
import { PersonaSidebar } from '#/features/personas'
import { MobileAppBar, useShowMobileAppBar } from '#/features/shell'
import { CurrentUserProvider, useProfile, useRealtimeSync, VaultProvider } from '#/data'
import { getCurrentUser } from '#/lib/appwrite'
import { APP_NAME } from '#/lib'

export const Route = createFileRoute('/app')({
  // The session lives in the browser, so the guard cannot run on the server.
  ssr: false,
  beforeLoad: async () => {
    const user = await getCurrentUser()
    if (!user) throw redirect({ to: '/auth' })
    return { user }
  },
  head: () => ({ meta: [{ title: `Chats · ${APP_NAME}` }] }),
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
  // With the phone app bar showing, it carries the home-indicator padding itself (spec 18).
  const appBar = useShowMobileAppBar()
  return (
    <TooltipProvider>
      <div
        className={cn(
          'flex h-dvh flex-col overflow-hidden bg-background pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]',
          appBar ? 'pb-0 md:pb-[env(safe-area-inset-bottom)]' : 'pb-[env(safe-area-inset-bottom)]',
        )}
      >
        <div className="flex min-h-0 flex-1">
          <PersonaSidebar userName={profile?.displayName || user.name} />
          <Outlet />
        </div>
        {appBar && <MobileAppBar />}
        <OnboardingDialog />
      </div>
    </TooltipProvider>
  )
}
