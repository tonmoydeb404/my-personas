import { createFileRoute } from '@tanstack/react-router'
import { VaultPage } from '#/features/settings'
import { APP_NAME } from '#/lib'

export const Route = createFileRoute('/app/settings/vault')({
  head: () => ({ meta: [{ title: `Key vault · ${APP_NAME}` }] }),
  component: VaultPage,
})
