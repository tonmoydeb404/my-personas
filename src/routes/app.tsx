import { cn } from 'cn'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { TooltipProvider } from '#/components'
import { OnboardingDialog } from '#/features/onboarding'
import { PersonaSidebar } from '#/features/personas'
import { MobileAppBar, PullToRefresh, VaultGate, useShowMobileAppBar } from '#/features/shell'
import {
  CurrentUserProvider,
  registerReplyCache,
  sweepReplies,
  useApiKeyReader,
  useProfile,
  useRealtimeSync,
  VaultProvider,
  useVault,
} from '#/data'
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

/**
 * The signed-in layout. Lives inside the providers so it can read the profile and vault.
 *
 * Spec 29: until the vault is unlocked (or created), the data screens are not mounted
 * at all — a `VaultGate` splash replaces the sidebar, outlet and app bar, so no
 * persona, chat, message or memory query runs. Only the profile and vault lookups
 * the onboarding dialog needs are live; realtime stays connected because invalidating
 * inactive queries never fetches.
 */
function AppFrame() {
  const { user } = Route.useRouteContext()
  const { data: profile } = useProfile()
  const vault = useVault()
  const readApiKey = useApiKeyReader()
  const queryClient = useQueryClient()
  useRealtimeSync()
  // The reply runner mirrors stored bubbles into the query cache (spec 40), and the sweep
  // answers threads left unanswered by a closed tab — both once, after the vault is unlocked
  // (spec 29: nothing data-side runs before that).
  const sweptRef = useRef(false)
  useEffect(() => {
    if (vault.status !== 'unlocked') return
    registerReplyCache(queryClient)
    if (sweptRef.current) return
    sweptRef.current = true
    void sweepReplies({ user, readApiKey }).catch(() => {})
  }, [vault.status])
  // `readApiKey` and `queryClient` are deliberately not dependencies: the sweep runs once per
  // unlock and captures that moment's reader (a re-unlock remounts the gate's flow anyway).
  // With the phone app bar showing, it carries the home-indicator padding itself (spec 18).
  const appBar = useShowMobileAppBar()
  const unlocked = vault.status === 'unlocked'
  const showAppBar = unlocked && appBar
  return (
    <TooltipProvider>
      <div
        className={cn(
          'flex h-dvh flex-col overflow-hidden bg-background pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]',
          showAppBar ? 'pb-0 md:pb-[env(safe-area-inset-bottom)]' : 'pb-[env(safe-area-inset-bottom)]',
        )}
      >
        {unlocked ? (
          <PullToRefresh refresh={() => queryClient.invalidateQueries()}>
            <div className="flex min-h-0 flex-1">
              <PersonaSidebar userName={profile?.displayName || user.name} />
              <Outlet />
            </div>
          </PullToRefresh>
        ) : (
          <VaultGate />
        )}
        {showAppBar && <MobileAppBar />}
        <OnboardingDialog />
      </div>
    </TooltipProvider>
  )
}
