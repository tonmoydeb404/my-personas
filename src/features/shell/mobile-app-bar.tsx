import { Link, useRouterState } from '@tanstack/react-router'
import { MessageCircleIcon, SettingsIcon, SquarePlusIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { useChats } from '#/data'

/** `/app`, `/app/<personaId>` (its chat list) and `/app/settings` are the top-level screens. */
const TOP_LEVEL = /^\/app(?:\/(?:settings|[^/]+))?\/?$/

/**
 * Whether the phone app bar belongs on a screen (spec 18). It is hidden in a thread (the composer
 * and keyboard need the height), on forms, and on settings pages, which are pushed screens with
 * their own back button. `/app/personas/new` has two segments so it never matches.
 */
export function showsMobileAppBar(pathname: string): boolean {
  return TOP_LEVEL.test(pathname)
}

/** `showsMobileAppBar` for the current route. */
export function useShowMobileAppBar(): boolean {
  return showsMobileAppBar(useRouterState({ select: (s) => s.location.pathname }))
}

type Destination = {
  label: string
  to: '/app' | '/app/personas/new' | '/app/settings'
  icon: LucideIcon
  active: (pathname: string) => boolean
  badge?: number
}

/**
 * The bottom app bar on phones: Chats, New persona and Settings, always one tap away from the
 * top-level screens. Hidden from `md` up, where the persona rail does this job (spec 18).
 */
export function MobileAppBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { data: chats = [] } = useChats()
  const unread = chats.reduce((sum, chat) => sum + chat.unread, 0)
  const inSettings = pathname.startsWith('/app/settings')

  const destinations: Array<Destination> = [
    { label: 'Chats', to: '/app', icon: MessageCircleIcon, active: () => !inSettings, badge: unread },
    { label: 'New persona', to: '/app/personas/new', icon: SquarePlusIcon, active: () => false },
    { label: 'Settings', to: '/app/settings', icon: SettingsIcon, active: () => inSettings },
  ]

  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {destinations.map(({ label, to, icon: Icon, active, badge }) => {
        const current = active(pathname)
        return (
          <Link
            key={to}
            to={to}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors',
              current ? 'text-brand-ink' : 'text-muted-foreground hover:text-foreground active:text-foreground',
            )}
          >
            <span className="relative">
              <Icon className="size-6" aria-hidden="true" />
              {badge ? (
                <span className="absolute -top-1 -right-2.5 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] leading-4 font-semibold text-primary-foreground">
                  <span className="sr-only">{badge} unread, </span>
                  {badge > 99 ? '99+' : badge}
                </span>
              ) : null}
            </span>
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
