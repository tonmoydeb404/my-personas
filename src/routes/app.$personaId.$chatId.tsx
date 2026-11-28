import { Link, createFileRoute } from '@tanstack/react-router'
import { StatusPane } from '#/components'
import { Conversation } from '#/features/chat'
import { useChats, usePersona } from '#/data'

export const Route = createFileRoute('/app/$personaId/$chatId')({ component: ChatRoute })

function ChatRoute() {
  const { personaId, chatId } = Route.useParams()
  const { data: persona } = usePersona(personaId)
  const { data: chats, isPending } = useChats()
  const chat = chats?.find((c) => c.id === chatId && c.personaId === personaId)

  if (isPending || !persona) return <StatusPane title="Loading…" />
  if (!chat) {
    return (
      <StatusPane
        title="Chat not found"
        body="It may have been removed, or the link is wrong."
        action={
          <Link
            to="/app/$personaId"
            params={{ personaId }}
            className="font-medium text-accent-ink underline underline-offset-4"
          >
            Back to chats
          </Link>
        }
      />
    )
  }

  return <Conversation key={chat.id} persona={persona} chat={chat} />
}
