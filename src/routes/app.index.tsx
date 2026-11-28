import { createFileRoute } from '@tanstack/react-router'
import { PersonaList } from '#/components/persona-list'
import { EmptyPane } from '#/components/empty-pane'

export const Route = createFileRoute('/app/')({ component: AppHome })

function AppHome() {
  return (
    <>
      <PersonaList />
      <EmptyPane
        title="Pick a persona"
        body="Choose someone from the left to see your chats with them."
      />
    </>
  )
}
