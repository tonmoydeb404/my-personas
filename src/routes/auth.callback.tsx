import { createFileRoute } from '@tanstack/react-router'
import { AuthCallbackPage } from '#/features/auth'
import { APP_NAME } from '#/lib'

const optionalString = (value: unknown) => (typeof value === 'string' ? value : undefined)

export const Route = createFileRoute('/auth/callback')({
  // Exchanges a one-time token in the browser; never render this on the server.
  ssr: false,
  validateSearch: (
    search: Record<string, unknown>,
  ): { userId?: string; secret?: string; state?: string } => ({
    userId: optionalString(search.userId),
    secret: optionalString(search.secret),
    state: optionalString(search.state),
  }),
  head: () => ({ meta: [{ title: `Signing in · ${APP_NAME}` }] }),
  component: Callback,
})

function Callback() {
  const { userId, secret, state } = Route.useSearch()
  return <AuthCallbackPage userId={userId} secret={secret} state={state} />
}
