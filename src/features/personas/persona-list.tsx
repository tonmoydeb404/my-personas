import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { LogOutIcon, SearchIcon, SettingsIcon, SquarePlusIcon } from 'lucide-react'
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  PersonaAvatar,
  Skeleton,
  ToggleGroup,
  ToggleGroupItem,
} from '#/components'
import { SignOutConfirm } from '#/features/auth'
import { ThemeToggle } from '#/features/theme'
import { useChats, usePersonas } from '#/data'
import { formatListTime } from '#/lib'

type Filter = 'all' | 'unread' | 'pinned' | 'archived'

/**
 * Mobile-only full-width persona list (first screen of the mobile flow:
 * personas -> sessions -> chat). Supports search and All/Unread/Pinned filters.
 * Each row previews the persona's most recent chat.
 */
export function PersonaList() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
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
  const archivedCount = personas.filter((p) => p.archived).length
  // Archived personas only appear under the Archived filter; every other view hides them (spec 28).
  const visible = personas
    .filter((p) => (filter === 'archived' ? p.archived : !p.archived))
    .filter((p) => (filter === 'unread' ? (unreadByPersona.get(p.id) ?? 0) > 0 : filter === 'pinned' ? p.pinned : true))
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.tagline.toLowerCase().includes(q))

  return (
    <section aria-label="Conversations" className="flex min-h-0 w-full flex-1 flex-col bg-background md:hidden">
      <header className="flex h-[67px] shrink-0 items-center pr-3 pl-5">
        <h1 className="m-0 text-[23px] font-bold tracking-[-0.018em] text-brand">Personas</h1>
        <div className="ml-auto flex items-center gap-1">
          <Button asChild variant="ghost" size="icon">
            <Link to="/app/personas/new" aria-label="New persona">
              <SquarePlusIcon />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon">
            <Link to="/app/settings" aria-label="Settings">
              <SettingsIcon />
            </Link>
          </Button>
          <ThemeToggle />
          <SignOutConfirm>
            <Button variant="ghost" size="icon" aria-label="Sign out">
              <LogOutIcon />
            </Button>
          </SignOutConfirm>
        </div>
      </header>

      <div className="flex flex-col gap-3 px-5 pb-1">
        <InputGroup className="h-[39px] rounded-full border-transparent bg-muted">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            type="search"
            name="persona-search"
            autoComplete="off"
            aria-label="Search personas"
            placeholder="Search personas…"
          />
        </InputGroup>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          spacing={2}
          value={filter}
          onValueChange={(value) => value && setFilter(value as Filter)}
          aria-label="Filter personas"
        >
          <ToggleGroupItem value="all">All</ToggleGroupItem>
          <ToggleGroupItem value="unread">Unread{unreadPersonas > 0 ? ` ${unreadPersonas}` : ''}</ToggleGroupItem>
          <ToggleGroupItem value="pinned">Pinned</ToggleGroupItem>
          <ToggleGroupItem value="archived">Archived{archivedCount > 0 ? ` ${archivedCount}` : ''}</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="thin-scroll mt-3 min-h-0 flex-1 overflow-y-auto px-2.5">
        <ItemGroup>
          {visible.map((p) => {
            const latest = latestByPersona.get(p.id)
            const unread = unreadByPersona.get(p.id) ?? 0
            return (
              <Item key={p.id} asChild>
                <Link to="/app/$personaId" params={{ personaId: p.id }}>
                  <ItemMedia>
                    <PersonaAvatar name={p.name} seed={p.id} avatarId={p.avatarId} />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="w-full min-w-0 justify-between gap-2">
                      <span className="truncate">{p.name}</span>
                      {latest && (
                        <span
                          className={
                            unread
                              ? 'shrink-0 text-xs font-normal text-brand'
                              : 'shrink-0 text-xs font-normal text-muted-foreground'
                          }
                        >
                          {formatListTime(latest.lastMessageAt)}
                        </span>
                      )}
                    </ItemTitle>
                    <ItemDescription className="truncate">
                      {latest?.lastMessagePreview || p.tagline || 'No messages yet'}
                    </ItemDescription>
                  </ItemContent>
                  {unread > 0 && (
                    <ItemActions>
                      <Badge>{unread}</Badge>
                    </ItemActions>
                  )}
                </Link>
              </Item>
            )
          })}
        </ItemGroup>

        {isPending && (
          <div className="flex flex-col gap-4 px-3 py-2" aria-label="Loading personas">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="size-[51px] shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        )}
        {isError && (
          <Alert variant="destructive" className="mx-3 my-4 w-auto">
            <AlertDescription>Couldn’t load your personas. Check your connection and refresh.</AlertDescription>
          </Alert>
        )}
        {!isPending && !isError && personas.length === 0 && (
          <p className="px-8 py-10 text-center text-sm text-muted-foreground">
            No personas yet. Tap + at the top to create your first one.
          </p>
        )}
        {personas.length > 0 && visible.length === 0 && (
          <p className="px-8 py-10 text-center text-sm text-muted-foreground">
            {filter === 'archived' ? 'No archived personas.' : 'No personas match.'}
          </p>
        )}
      </div>
    </section>
  )
}
