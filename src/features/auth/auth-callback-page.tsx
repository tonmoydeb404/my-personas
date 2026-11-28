import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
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
        <div role="status" className="text-center">
          {error ? (
            <>
              <p className="m-0 text-[17px] text-ink">{error}</p>
              <Link
                to="/auth"
                className="mt-4 inline-block rounded-full bg-accent px-6 py-3 font-semibold text-[#f4fbfa] hover:bg-accent-ink"
              >
                Back to sign in
              </Link>
            </>
          ) : (
            <p className="m-0 text-[17px] text-ink-2">Signing you in…</p>
          )}
        </div>
      </main>
    </div>
  )
}
