import { createFileRoute } from '@tanstack/react-router'
import { PrivacyPage } from '#/features/legal'
import { APP_NAME, publicPageHead } from '#/lib'

export const Route = createFileRoute('/privacy')({
  head: () =>
    publicPageHead({
      title: `Privacy Policy · ${APP_NAME}`,
      description: `What ${APP_NAME} collects, why, and the choices you have.`,
      path: '/privacy',
    }),
  component: PrivacyPage,
})
