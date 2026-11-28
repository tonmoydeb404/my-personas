import { createFileRoute, notFound } from '@tanstack/react-router'
import { Conversation } from '#/components/conversation'
import { getPersona } from '#/lib/mock'

export const Route = createFileRoute('/app/$personaId/$chatId')({
  loader: ({ params }) => {
    const persona = getPersona(params.personaId)
    const session = persona?.sessions.find((s) => s.id === params.chatId)
    if (!persona || !session) throw notFound()
    return { persona, session }
  },
  component: ChatRoute,
})

function ChatRoute() {
  const { persona, session } = Route.useLoaderData()
  return <Conversation key={session.id} persona={persona} session={session} />
}
