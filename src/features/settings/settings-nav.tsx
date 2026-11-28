import { Link, useRouterState } from '@tanstack/react-router'
import { ChevronLeftIcon } from 'lucide-react'
import { Button, Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '#/components'
import { cn } from 'cn'
import { SETTINGS_SECTIONS } from './settings-sections'

/**
 * The list of settings pages. A column beside the page on desktop; on mobile it is its own
 * screen (shown only at `/app/settings`, hidden while a page is open).
 */
export function SettingsNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const onList = pathname.replace(/\/$/, '') === '/app/settings'
  // One level-1 heading per screen: the page title owns it unless this list is the whole screen.
  const Title = onList ? 'h1' : 'h2'

  return (
    <nav
      aria-label="Settings"
      className={cn(
        'min-h-0 w-full shrink-0 flex-col border-r bg-background md:flex md:w-[300px] lg:w-[340px]',
        onList ? 'flex' : 'hidden',
      )}
    >
      <header className="flex h-[67px] shrink-0 items-center gap-3 pr-4 pl-2 md:pl-5">
        <Button asChild variant="ghost" size="icon" className="md:hidden">
          <Link to="/app" aria-label="Back to chats">
            <ChevronLeftIcon />
          </Link>
        </Button>
        <Title className="m-0 text-[23px] font-bold tracking-[-0.018em] text-brand">Settings</Title>
      </header>

      <ItemGroup className="thin-scroll min-h-0 flex-1 gap-1 overflow-y-auto p-2.5">
        {SETTINGS_SECTIONS.map((section) => {
          const active = pathname.replace(/\/$/, '') === section.path
          return (
            <Item key={section.id} asChild variant={active ? 'muted' : 'default'}>
              <Link to={section.path} aria-current={active ? 'page' : undefined}>
                <ItemContent>
                  <ItemTitle className="break-words">{section.title}</ItemTitle>
                  <ItemDescription className="break-words">{section.description}</ItemDescription>
                </ItemContent>
              </Link>
            </Item>
          )
        })}
      </ItemGroup>
    </nav>
  )
}
