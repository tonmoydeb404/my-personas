import { createFileRoute } from '@tanstack/react-router'
import { SettingsPage } from '#/features/settings'

export const Route = createFileRoute('/app/settings')({
  head: () => ({ meta: [{ title: 'Settings · Personas' }] }),
  component: SettingsPage,
})
