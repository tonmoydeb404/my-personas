import { useState } from 'react'
import {
  Link,
  useNavigate,
  useParams,
  useRouterState,
} from '@tanstack/react-router'
import {
  ChevronLeftIcon,
  PencilIcon,
  SearchIcon,
  SquarePlusIcon,
} from 'lucide-react'
import { cn } from 'cn'
import {
  Alert,
  AlertDescription,
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  PersonaAvatar,
  Skeleton,
  Spinner,
} from '#/components'
import { useEditPersona } from '#/features/personas'
import { useChats, useCreateChat } from '#/data'
import type { Persona } from '#/data'
import { formatListTime } from '#/lib'

/**
 * The chats a user has had with one persona (second column on desktop,
 * second screen on mobile). Hidden on mobile while a chat or the persona editor is open.
 * "New chat" creates a chat and navigates straight to it.
 */
export function SessionList({ persona }: { persona: Persona }) {
  const [query, setQuery] = useState('')
  const [createError, setCreateError] = useState(false)
  const { chatId } = useParams({ strict: false })
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  // A deeper pane is open on top of the list: a chat, or the persona editor (spec 20).
  const paneCovered = Boolean(chatId) || pathname.endsWith('/edit')
  const navigate = useNavigate()
  const { data: allChats = [], isPending, isError } = useChats()
  const createChat = useCreateChat()
  const editPersona = useEditPersona()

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

  return (
    <section
      aria-label={`Chats with ${persona.name}`}
      className={cn(
        'min-h-0 w-full shrink-0 flex-col border-r bg-background md:flex md:w-[360px] lg:w-[400px]',
        paneCovered ? 'hidden' : 'flex',
      )}
    >
      <header className="flex h-[67px] shrink-0 items-center gap-3 pr-3 pl-2 md:pl-5">
        <Button asChild variant="ghost" size="icon" className="md:hidden">
          <Link to="/app" aria-label="Back to personas">
            <ChevronLeftIcon />
          </Link>
        </Button>
        <PersonaAvatar name={persona.name} seed={persona.id} avatarId={persona.avatarId} size={41} />
        <div className="min-w-0">
          <h1 className="m-0 truncate text-lg font-medium tracking-[-0.008em]">
            {persona.name}
          </h1>
          <p className="m-0 truncate text-[13px] text-muted-foreground">
            {persona.tagline}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="New chat"
            onClick={() => void startNew()}
            disabled={createChat.isPending}
          >
            {createChat.isPending ? <Spinner /> : <SquarePlusIcon />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Edit persona"
            onClick={editPersona}
          >
            <PencilIcon />
          </Button>
        </div>
      </header>

      <div className="px-5 pb-1">
        <InputGroup className="h-[39px] rounded-full border-transparent bg-muted">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            name="session-search"
            autoComplete="off"
            aria-label="Search chats"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats…"
          />
        </InputGroup>
      </div>

      {createError && (
        <Alert variant="destructive" className="mx-5 mt-3 w-auto">
          <AlertDescription>
            Couldn’t start a new chat. Try again.
          </AlertDescription>
        </Alert>
      )}

      <div className="thin-scroll mt-3 min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
        <ItemGroup>
          {chats.map((chat) => {
            const active = chat.id === chatId
            return (
              <Item
                key={chat.id}
                asChild
                variant={active ? 'muted' : 'default'}
              >
                <Link
                  to="/app/$personaId/$chatId"
                  params={{ personaId: persona.id, chatId: chat.id }}
                  aria-current={active ? 'page' : undefined}
                >
                  <ItemContent className="min-w-0">
                    <ItemTitle className="w-full min-w-0 justify-between gap-2">
                      <span className="truncate">{chat.title}</span>
                      <span
                        className={cn(
                          'shrink-0 text-xs font-normal',
                          active ? 'text-brand' : 'text-muted-foreground',
                        )}
                      >
                        {formatListTime(chat.lastMessageAt)}
                      </span>
                    </ItemTitle>
                    <ItemDescription className="truncate">
                      {chat.lastMessagePreview || 'No messages yet'}
                    </ItemDescription>
                  </ItemContent>
                </Link>
              </Item>
            )
          })}
        </ItemGroup>
        {isPending && (
          <div
            className="flex flex-col gap-4 px-3 py-2"
            aria-label="Loading chats"
          >
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            ))}
          </div>
        )}
        {isError && (
          <Alert variant="destructive" className="mx-3 my-4 w-auto">
            <AlertDescription>
              Couldn’t load chats. Check your connection and refresh.
            </AlertDescription>
          </Alert>
        )}
        {!isPending && !isError && chats.length === 0 && (
          <p className="px-8 py-10 text-center text-sm text-muted-foreground">
            {q
              ? 'No chats match.'
              : `No chats with ${persona.name} yet. Start one with the + button.`}
          </p>
        )}
      </div>
    </section>
  )
}
