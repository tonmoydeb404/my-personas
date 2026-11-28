import { createFileRoute } from '@tanstack/react-router'
import { VaultPage } from '#/features/settings'

export const Route = createFileRoute('/app/settings/vault')({
  head: () => ({ meta: [{ title: 'Key vault · Personas' }] }),
  component: VaultPage,
})
