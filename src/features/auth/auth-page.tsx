import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { GoogleIcon, SparkMark } from '#/components'
import { SiteHeader } from '#/features/site'
import { APP_NAME } from '#/lib'
import { signInWithGoogle } from '#/lib/appwrite'

/**
 * Sign-in page. Google is the only sign-in method.
 *
 * @param failed - true when Appwrite sent the user back after a failed sign-in.
 */
export function AuthPage({ failed = false }: { failed?: boolean }) {
  const [redirecting, setRedirecting] = useState(false)

  const handleSignIn = () => {
    setRedirecting(true)
    signInWithGoogle()
  }

  return (
    <div className="wallpaper flex min-h-dvh flex-col">
      <SiteHeader showAuthLinks={false} />
      <main id="main" className="flex flex-1 items-center justify-center px-5 pt-4 pb-24">
        <div className="w-full max-w-[400px] rounded-[22px] bg-surface px-7 py-9 text-center shadow-[0_30px_60px_-30px_rgba(18,32,31,0.4),0_2px_6px_rgba(18,32,31,0.08)] sm:px-9">
          <span className="mx-auto flex size-14 items-center justify-center rounded-[18px] bg-accent shadow-pop">
            <SparkMark size={34} />
          </span>
          <h1 className="font-display mt-6 mb-0 text-[1.9rem] leading-tight font-bold tracking-[-0.025em] text-balance">
            Sign in to <span translate="no">{APP_NAME}</span>
          </h1>
          <p className="mx-auto mt-2.5 max-w-[30ch] text-[15.5px] leading-relaxed text-ink-3 text-pretty">
            Your personas and chats sync across every device you use.
          </p>

          {failed && (
            <p role="alert" className="mt-6 mb-0 text-[14.5px] text-[#9c3f5c]">
              Google sign-in didn’t complete. Try again.
            </p>
          )}

          <button
            onClick={handleSignIn}
            disabled={redirecting}
            className="mt-8 flex h-[52px] w-full items-center justify-center gap-3 rounded-full border border-line bg-surface text-[16.5px] font-medium text-ink shadow-soft transition duration-250 ease-pop hover:bg-hover active:scale-[0.99] disabled:opacity-60"
          >
            <GoogleIcon />
            {redirecting ? 'Redirecting to Google…' : 'Continue with Google'}
          </button>

          <p className="mt-6 text-[13.5px] leading-relaxed text-ink-3">
            By continuing, you agree to the{' '}
            <Link to="/terms" className="text-ink-2 underline underline-offset-4 hover:text-ink">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link to="/privacy" className="text-ink-2 underline underline-offset-4 hover:text-ink">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  )
}
