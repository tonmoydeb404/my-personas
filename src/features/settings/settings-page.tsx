import { Link } from '@tanstack/react-router'
import { ChevronLeftIcon } from '#/components'
import { ConnectionsCard } from './connections-card'
import { VaultCard } from './vault-card'

/** Settings: the key vault and provider connections (spec 06). */
export function SettingsPage() {
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
      <header className="flex h-[67px] shrink-0 items-center gap-3 border-b border-line-soft px-2 md:px-6">
        <Link
          to="/app"
          aria-label="Back"
          className="flex size-9 items-center justify-center rounded-full text-ink-2 transition duration-250 ease-pop hover:bg-hover hover:text-ink md:hidden"
        >
          <ChevronLeftIcon />
        </Link>
        <h1 className="m-0 text-lg font-medium tracking-[-0.008em]">Settings</h1>
      </header>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto bg-field px-4 py-6 md:px-10">
        <div className="mx-auto flex max-w-[640px] flex-col gap-5">
          <VaultCard />
          <ConnectionsCard />
        </div>
      </div>
    </section>
  )
}
