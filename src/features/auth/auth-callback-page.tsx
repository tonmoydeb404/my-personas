import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Spinner,
} from '#/components'
import { SiteHeader } from '#/features/site'
import { completeSignIn } from '#/lib/appwrite'

/**
 * Landing spot for Google sign-in (`/auth/callback`). Exchanges the one-time
 * token in the URL for a session, then enters the app.
 *
 * The token is single-use, so the exchange is guarded to run once even though
 * React StrictMode runs effects twice in development.
 */
export function AuthCallbackPage({
  userId,
  secret,
  state,
}: {
  userId?: string
  secret?: string
  state?: string
}) {
  const navigate = useNavigate()
  const started = useRef(false)
  const [error, setError] = useState<string | null>(
    userId && secret ? null : 'This sign-in link is incomplete. Please try again.',
  )

  useEffect(() => {
    if (started.current || !userId || !secret) return
    started.current = true
    completeSignIn({ userId, secret, state })
      .then(() => navigate({ to: '/app', replace: true }))
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Sign-in failed. Please try again.')
      })
  }, [userId, secret, state, navigate])

  return (
    <div className="wallpaper flex min-h-dvh flex-col">
      <SiteHeader showAuthLinks={false} />
      <main id="main" className="flex flex-1 items-center justify-center px-5 pb-24">
        <Empty role="status">
          <EmptyHeader>
            {!error && <Spinner className="size-6" />}
            <EmptyTitle>{error ? 'Couldn’t sign you in' : 'Signing you in…'}</EmptyTitle>
            {error && <EmptyDescription>{error}</EmptyDescription>}
          </EmptyHeader>
          {error && (
            <EmptyContent>
              <Button asChild>
                <Link to="/auth">Back to sign in</Link>
              </Button>
            </EmptyContent>
          )}
        </Empty>
      </main>
    </div>
  )
}
