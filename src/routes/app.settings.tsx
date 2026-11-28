import { createFileRoute } from '@tanstack/react-router'
import { SettingsLayout } from '#/features/settings'

export const Route = createFileRoute('/app/settings')({
  head: () => ({ meta: [{ title: 'Settings · Personas' }] }),
  component: SettingsLayout,
})
