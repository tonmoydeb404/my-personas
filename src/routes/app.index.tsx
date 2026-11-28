import { createFileRoute } from '@tanstack/react-router'
import { EmptyPane } from '#/components'
import { PersonaList } from '#/features/personas'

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
