import { createFileRoute, redirect } from '@tanstack/react-router'
import { AuthPage } from '#/features/auth'
import { APP_NAME } from '#/lib'
import { getCurrentUser } from '#/lib/appwrite'

export const Route = createFileRoute('/auth/')({
  // The session lives in the browser, so the redirect check cannot run on the server.
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { error?: string } =>
    typeof search.error === 'string' ? { error: search.error } : {},
  beforeLoad: async () => {
    // Already signed in: skip the sign-in page.
    if (await getCurrentUser()) throw redirect({ to: '/app' })
  },
  head: () => ({ meta: [{ title: `Sign in · ${APP_NAME}` }] }),
  component: SignIn,
})

function SignIn() {
  const { error } = Route.useSearch()
  return <AuthPage failed={Boolean(error)} />
}
