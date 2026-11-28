import { useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import {
  Avatar,
  ChevronLeftIcon,
  MoreIcon,
  PlusSquareIcon,
  SearchIcon,
} from '#/components'
import { newSession } from '#/lib'
import type { Persona } from '#/lib'

/**
 * The chats a user has had with one persona (second column on desktop,
 * second screen on mobile). Hidden on mobile while a chat is open.
 * "New chat" creates a session and navigates straight to it.
 */
export function SessionList({ persona }: { persona: Persona }) {
  const [query, setQuery] = useState('')
  const { chatId } = useParams({ strict: false })
  const navigate = useNavigate()

  const q = query.trim().toLowerCase()
  const sessions = persona.sessions.filter(
    (s) => !q || s.title.toLowerCase().includes(q),
  )

  const startNew = () => {
    const created = newSession(persona.id)
    if (created) {
      void navigate({
        to: '/app/$personaId/$chatId',
        params: { personaId: persona.id, chatId: created.id },
      })
    }
  }

  const iconBtn =
    'flex size-9 items-center justify-center rounded-full text-ink-2 transition duration-250 ease-pop hover:bg-hover hover:text-ink'

  return (
    <section
      aria-label={`Chats with ${persona.name}`}
      className={`min-h-0 w-full shrink-0 flex-col border-r border-line bg-surface md:flex md:w-[360px] lg:w-[400px] ${
        chatId ? 'hidden' : 'flex'
      }`}
    >
      <header className="flex h-[67px] shrink-0 items-center gap-3 pr-4 pl-2 md:pl-[21px]">
        <Link to="/app" aria-label="Back to personas" className={`${iconBtn} md:hidden`}>
          <ChevronLeftIcon />
        </Link>
        <Avatar name={persona.name} tint={persona.tint} size={41} />
        <div className="min-w-0">
          <h1 className="m-0 truncate text-lg font-medium tracking-[-0.008em]">{persona.name}</h1>
          <p className="m-0 truncate text-[13px] text-ink-3">{persona.tagline}</p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <button aria-label="New chat" onClick={startNew} className={iconBtn}>
            <PlusSquareIcon />
          </button>
          <button aria-label="Persona menu" className={iconBtn}>
            <MoreIcon />
          </button>
        </div>
      </header>

      <div className="mt-1 px-[21px]">
        <label className="flex h-[39px] items-center gap-[13px] rounded-[20px] bg-field px-4 text-[15px] text-ink-3 transition-colors duration-300 ease-pop focus-within:outline-2 focus-within:outline-accent hover:bg-[#eef2f2]">
          <SearchIcon />
          <input
            type="search"
            name="session-search"
            autoComplete="off"
            aria-label="Search chats"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats…"
            className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-3"
          />
        </label>
      </div>

      <ul className="thin-scroll mt-3 min-h-0 flex-1 overflow-y-auto pb-3">
        {sessions.map((s) => {
          const last = s.messages.at(-1)
          const active = s.id === chatId
          return (
            <li key={s.id}>
              <Link
                to="/app/$personaId/$chatId"
                params={{ personaId: persona.id, chatId: s.id }}
                aria-current={active ? 'page' : undefined}
                className={`mx-2.5 flex h-[77px] flex-col justify-center rounded-md px-[15px] transition-colors duration-200 ease-pop ${
                  active ? 'bg-hover hover:bg-[#edf1f1]' : 'hover:bg-hover'
                }`}
              >
                <div className="flex items-baseline gap-2.5">
                  <span className="min-w-0 truncate text-[16.5px] font-medium tracking-[-0.005em]">
                    {s.title}
                  </span>
                  <span className={`ml-auto shrink-0 text-[13px] ${active ? 'text-accent' : 'text-ink-3'}`}>
                    {s.updatedAt}
                  </span>
                </div>
                <span className="mt-[5px] truncate text-[15px] text-ink-3">
                  {last ? `${last.role === 'user' ? 'You: ' : ''}${last.text.replace(/\n/g, ' ')}` : 'No messages yet'}
                </span>
              </Link>
            </li>
          )
        })}
        {sessions.length === 0 && (
          <li className="px-8 py-10 text-center text-[15px] text-ink-3">
            No chats match. Start a new one with the + button.
          </li>
        )}
      </ul>
    </section>
  )
}
