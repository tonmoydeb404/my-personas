import { createFileRoute } from '@tanstack/react-router'
import { ProfilePage } from '#/features/settings'
import { APP_NAME } from '#/lib'

export const Route = createFileRoute('/app/settings/profile')({
  head: () => ({ meta: [{ title: `Profile · ${APP_NAME}` }] }),
  component: ProfilePage,
})
