import { createFileRoute } from '@tanstack/react-router'
import { TermsPage } from '#/features/legal'
import { APP_NAME, publicPageHead } from '#/lib'

export const Route = createFileRoute('/terms')({
  head: () =>
    publicPageHead({
      title: `Terms of Service · ${APP_NAME}`,
      description: `The terms for using ${APP_NAME}.`,
      path: '/terms',
    }),
  component: TermsPage,
})
