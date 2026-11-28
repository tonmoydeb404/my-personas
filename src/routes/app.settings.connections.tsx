import { createFileRoute } from '@tanstack/react-router'
import { ConnectionsPage } from '#/features/settings'

export const Route = createFileRoute('/app/settings/connections')({
  head: () => ({ meta: [{ title: 'Connections · Personas' }] }),
  component: ConnectionsPage,
})
