import { useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import {
  Avatar,
  ChevronLeftIcon,
  EditIcon,
  PlusSquareIcon,
  SearchIcon,
} from '#/components'
import { useChats, useCreateChat } from '#/data'
import type { Persona } from '#/data'
import { formatListTime } from '#/lib'

/**
 * The chats a user has had with one persona (second column on desktop,
 * second screen on mobile). Hidden on mobile while a chat is open.
 * "New chat" creates a chat and navigates straight to it.
 */
export function SessionList({ persona }: { persona: Persona }) {
  const [query, setQuery] = useState('')
  const [createError, setCreateError] = useState(false)
  const { chatId } = useParams({ strict: false })
  const navigate = useNavigate()
  const { data: allChats = [], isPending, isError } = useChats()
  const createChat = useCreateChat()

  const q = query.trim().toLowerCase()
  const chats = allChats
    .filter((c) => c.personaId === persona.id)
    .filter((c) => !q || c.title.toLowerCase().includes(q))

  const startNew = async () => {
    setCreateError(false)
    try {
      const created = await createChat.mutateAsync(persona.id)
      await navigate({
        to: '/app/$personaId/$chatId',
        params: { personaId: persona.id, chatId: created.id },
      })
    } catch {
      setCreateError(true)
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
        <Avatar name={persona.name} seed={persona.id} size={41} />
        <div className="min-w-0">
          <h1 className="m-0 truncate text-lg font-medium tracking-[-0.008em]">{persona.name}</h1>
          <p className="m-0 truncate text-[13px] text-ink-3">{persona.tagline}</p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            aria-label="New chat"
            onClick={() => void startNew()}
            disabled={createChat.isPending}
            className={`${iconBtn} disabled:opacity-60`}
          >
            <PlusSquareIcon />
          </button>
          <Link
            to="/app/personas/$personaId/edit"
            params={{ personaId: persona.id }}
            aria-label="Edit persona"
            className={iconBtn}
          >
            <EditIcon />
          </Link>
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

      {createError && (
        <p role="alert" className="mx-[21px] mt-3 mb-0 text-[14px] text-[#9c3f5c]">
          Couldn’t start a new chat. Try again.
        </p>
      )}

      <ul className="thin-scroll mt-3 min-h-0 flex-1 overflow-y-auto pb-3">
        {chats.map((chat) => {
          const active = chat.id === chatId
          return (
            <li key={chat.id}>
              <Link
                to="/app/$personaId/$chatId"
                params={{ personaId: persona.id, chatId: chat.id }}
                aria-current={active ? 'page' : undefined}
                className={`mx-2.5 flex h-[77px] flex-col justify-center rounded-md px-[15px] transition-colors duration-200 ease-pop ${
                  active ? 'bg-hover hover:bg-[#edf1f1]' : 'hover:bg-hover'
                }`}
              >
                <div className="flex items-baseline gap-2.5">
                  <span className="min-w-0 truncate text-[16.5px] font-medium tracking-[-0.005em]">
                    {chat.title}
                  </span>
                  <span className={`ml-auto shrink-0 text-[13px] ${active ? 'text-accent' : 'text-ink-3'}`}>
                    {formatListTime(chat.lastMessageAt)}
                  </span>
                </div>
                <span className="mt-[5px] truncate text-[15px] text-ink-3">
                  {chat.lastMessagePreview || 'No messages yet'}
                </span>
              </Link>
            </li>
          )
        })}
        {isPending && <li className="px-8 py-10 text-center text-[15px] text-ink-3">Loading…</li>}
        {isError && (
          <li role="alert" className="px-8 py-10 text-center text-[15px] text-ink-3">
            Couldn’t load chats. Check your connection and refresh.
          </li>
        )}
        {!isPending && !isError && chats.length === 0 && (
          <li className="px-8 py-10 text-center text-[15px] text-ink-3">
            {q ? 'No chats match.' : `No chats with ${persona.name} yet. Start one with the + button.`}
          </li>
        )}
      </ul>
    </section>
  )
}
