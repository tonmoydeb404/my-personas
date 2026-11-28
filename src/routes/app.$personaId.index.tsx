import { createFileRoute } from '@tanstack/react-router'
import { EmptyPane } from '#/components'

export const Route = createFileRoute('/app/$personaId/')({
  component: () => (
    <EmptyPane
      title="Open a chat"
      body="Pick a chat from the list, or start a new one with the + button."
    />
  ),
})
