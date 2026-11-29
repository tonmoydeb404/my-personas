import { createFileRoute } from '@tanstack/react-router'
import { ConnectionsPage } from '#/features/settings'
import { APP_NAME } from '#/lib'

export const Route = createFileRoute('/app/settings/connections')({
  head: () => ({ meta: [{ title: `Connections · ${APP_NAME}` }] }),
  component: ConnectionsPage,
})
