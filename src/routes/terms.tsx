import { createFileRoute } from '@tanstack/react-router'
import { TermsPage } from '#/features/legal'
import { APP_NAME } from '#/lib'

export const Route = createFileRoute('/terms')({
  head: () => ({ meta: [{ title: `Terms of Service · ${APP_NAME}` }] }),
  component: TermsPage,
})
