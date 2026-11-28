import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Avatar,
  ChevronDownIcon,
  PlusSquareIcon,
  SearchIcon,
  SettingsIcon,
  SignOutIcon,
} from '#/components'
import { useSignOut } from '#/features/auth'
import { useChats, usePersonas } from '#/data'
import { formatListTime } from '#/lib'

type Filter = 'all' | 'unread' | 'pinned'

/**
 * Mobile-only full-width persona list (first screen of the mobile flow:
 * personas -> sessions -> chat). Supports search and All/Unread/Pinned filters.
 * Each row previews the persona's most recent chat.
 */
export function PersonaList() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const signOut = useSignOut()
  const { data: personas = [], isPending, isError } = usePersonas()
  const { data: chats = [] } = useChats()

  // `chats` is newest-first, so the first chat found per persona is its latest.
  const latestByPersona = new Map<string, (typeof chats)[number]>()
  const unreadByPersona = new Map<string, number>()
  for (const chat of chats) {
    if (!latestByPersona.has(chat.personaId)) latestByPersona.set(chat.personaId, chat)
    unreadByPersona.set(chat.personaId, (unreadByPersona.get(chat.personaId) ?? 0) + chat.unread)
  }

  const q = query.trim().toLowerCase()
  const unreadPersonas = personas.filter((p) => (unreadByPersona.get(p.id) ?? 0) > 0).length
  const visible = personas
    .filter((p) =>
      filter === 'unread' ? (unreadByPersona.get(p.id) ?? 0) > 0 : filter === 'pinned' ? p.pinned : true,
    )
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.tagline.toLowerCase().includes(q))

  const chip = (id: Filter, label: string, count?: number) => (
    <button
      onClick={() => setFilter(id)}
      aria-pressed={filter === id}
      className={`inline-flex h-[29px] items-center gap-1.5 rounded-[15px] border px-[13px] text-[15px] whitespace-nowrap transition duration-250 ease-pop active:scale-[0.97] ${
        filter === id
          ? 'border-transparent bg-accent-soft font-medium text-accent-ink'
          : 'border-line bg-surface text-ink-2 hover:bg-hover'
      }`}
    >
      {label}
      {count ? <span className="text-[12.5px] text-ink-3">{count}</span> : null}
    </button>
  )

  const iconBtn =
    'flex size-9 items-center justify-center rounded-full text-ink-2 transition duration-250 ease-pop hover:bg-hover hover:text-ink'

  return (
    <section
      aria-label="Conversations"
      className="flex min-h-0 w-full flex-1 flex-col bg-surface md:hidden"
    >
      <header className="flex h-[67px] shrink-0 items-center pr-[23px] pl-[21px]">
        <h1 className="m-0 text-[23px] font-bold tracking-[-0.018em] text-accent">Personas</h1>
        <div className="ml-auto flex items-center gap-[18px]">
          <Link to="/app/personas/new" aria-label="New persona" className={iconBtn}>
            <PlusSquareIcon />
          </Link>
          <Link to="/app/settings" aria-label="Settings" className={iconBtn}>
            <SettingsIcon />
          </Link>
          <button onClick={() => void signOut()} aria-label="Sign out" className={iconBtn}>
            <SignOutIcon />
          </button>
        </div>
      </header>

      <div className="mt-1 px-[21px]">
        <label className="flex h-[39px] items-center gap-[13px] rounded-[20px] bg-field px-4 text-[15px] text-ink-3 transition-colors duration-300 ease-pop focus-within:outline-2 focus-within:outline-accent hover:bg-[#eef2f2]">
          <SearchIcon />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            type="search"
            name="persona-search"
            autoComplete="off"
            aria-label="Search personas"
            placeholder="Search personas…"
            className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-3"
          />
        </label>
      </div>

      <div className="mt-[15px] flex items-center gap-2 px-[21px]">
        {chip('all', 'All')}
        {chip('unread', 'Unread', unreadPersonas)}
        {chip('pinned', 'Pinned')}
        <button
          aria-label="More filters"
          className="flex size-[29px] items-center justify-center rounded-[15px] border border-line bg-surface text-ink-2 hover:bg-hover"
        >
          <ChevronDownIcon />
        </button>
      </div>

      <div className="thin-scroll mt-[13px] min-h-0 flex-1 overflow-y-auto">
        {visible.map((p) => {
          const latest = latestByPersona.get(p.id)
          const unread = unreadByPersona.get(p.id) ?? 0
          return (
            <Link
              key={p.id}
              to="/app/$personaId"
              params={{ personaId: p.id }}
              className="mx-2.5 flex h-[77px] items-center gap-4 rounded-md pr-2 pl-[15px] transition-colors duration-200 ease-pop hover:bg-hover"
            >
              <Avatar name={p.name} seed={p.id} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2.5">
                  <span className="min-w-0 truncate text-[16.5px] font-medium tracking-[-0.005em]">
                    {p.name}
                  </span>
                  {latest && (
                    <span className={`ml-auto shrink-0 text-[13px] ${unread ? 'text-accent' : 'text-ink-3'}`}>
                      {formatListTime(latest.lastMessageAt)}
                    </span>
                  )}
                </div>
                <div className="mt-[5px] flex items-center gap-2.5">
                  <span className="min-w-0 flex-1 truncate text-[15px] text-ink-3">
                    {latest?.lastMessagePreview || p.tagline || 'No messages yet'}
                  </span>
                  {unread > 0 && (
                    <span className="block h-[21px] min-w-[21px] shrink-0 rounded-[11px] bg-accent px-[5px] text-center text-xs leading-[21px] font-semibold text-[#f4fbfa]">
                      {unread}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          )
        })}

        {isPending && <p className="px-8 py-10 text-center text-[15px] text-ink-3">Loading…</p>}
        {isError && (
          <p role="alert" className="px-8 py-10 text-center text-[15px] text-ink-3">
            Couldn’t load your personas. Check your connection and refresh.
          </p>
        )}
        {!isPending && !isError && personas.length === 0 && (
          <p className="px-8 py-10 text-center text-[15px] text-ink-3">
            No personas yet. Create your first one below.
          </p>
        )}
        {personas.length > 0 && visible.length === 0 && (
          <p className="px-8 py-10 text-center text-[15px] text-ink-3">No personas match.</p>
        )}
      </div>

      <footer className="flex h-[67px] shrink-0 items-center justify-center border-t border-line bg-surface">
        <Link
          to="/app/personas/new"
          className="flex items-center gap-[15px] text-base text-accent-ink transition-opacity duration-250 ease-pop hover:opacity-75"
        >
          <span className="flex size-9 items-center justify-center rounded-md bg-accent text-[#f4fbfa] shadow-[0_4px_10px_-4px_rgba(15,125,118,0.55)]">
            <PlusSquareIcon />
          </span>
          Create a persona
        </Link>
      </footer>
    </section>
  )
}
