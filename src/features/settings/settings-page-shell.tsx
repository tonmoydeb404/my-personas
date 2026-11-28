import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeftIcon } from 'lucide-react'
import { Button } from '#/components'

/**
 * The frame every settings page shares: a header with the page title (and a back button on
 * mobile) above a scrolling body. The body is a single fluid column, so nothing has a fixed width
 * and the page stays usable when zoomed in or on a narrow screen.
 */
export function SettingsPageShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
      <header className="flex h-[67px] shrink-0 items-center gap-3 border-b px-2 md:px-6">
        <Button asChild variant="ghost" size="icon" className="md:hidden">
          <Link to="/app/settings" aria-label="Back to settings">
            <ChevronLeftIcon />
          </Link>
        </Button>
        <h1 className="m-0 min-w-0 text-lg font-medium tracking-[-0.008em] break-words">{title}</h1>
      </header>
      <div className="thin-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-muted px-4 py-6 md:px-8">
        <div className="mx-auto flex min-w-0 max-w-[640px] flex-col gap-5">{children}</div>
      </div>
    </section>
  )
}
