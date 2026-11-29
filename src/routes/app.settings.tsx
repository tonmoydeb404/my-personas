import { createFileRoute } from '@tanstack/react-router'
import { SettingsLayout } from '#/features/settings'
import { APP_NAME } from '#/lib'

export const Route = createFileRoute('/app/settings')({
  head: () => ({ meta: [{ title: `Settings · ${APP_NAME}` }] }),
  component: SettingsLayout,
})
