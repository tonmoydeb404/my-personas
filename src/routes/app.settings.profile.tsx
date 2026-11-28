import { createFileRoute } from '@tanstack/react-router'
import { ProfilePage } from '#/features/settings'

export const Route = createFileRoute('/app/settings/profile')({
  head: () => ({ meta: [{ title: 'Profile · Personas' }] }),
  component: ProfilePage,
})
