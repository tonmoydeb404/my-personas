import { createFileRoute } from '@tanstack/react-router'
import { PrivacyPage } from '#/features/legal'
import { APP_NAME } from '#/lib'

export const Route = createFileRoute('/privacy')({
  head: () => ({ meta: [{ title: `Privacy Policy · ${APP_NAME}` }] }),
  component: PrivacyPage,
})
