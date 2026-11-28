import { Link } from '@tanstack/react-router'
import { SparkMark } from '#/components'
import { APP_NAME } from '#/lib'

/**
 * Header shared by the landing, auth and legal pages (not the app shell).
 * Includes a skip link so keyboard users can jump past the header.
 *
 * @param showAuthLinks - hide "Sign in" / "Open app" on the auth page itself.
 */
export function SiteHeader({ showAuthLinks = true }: { showAuthLinks?: boolean }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-accent-ink focus:shadow-pop"
      >
        Skip to main content
      </a>
      <header className="mx-auto flex h-[72px] w-full max-w-[1200px] items-center px-5 md:px-8">
        <Link to="/" className="flex items-center gap-2.5 rounded-md" translate="no">
          <span className="flex size-9 items-center justify-center rounded-md bg-accent shadow-[0_4px_10px_-4px_rgba(15,125,118,0.55)]">
            <SparkMark size={24} />
          </span>
          <span className="font-display text-[21px] font-bold tracking-[-0.02em] text-ink">
            {APP_NAME}
          </span>
        </Link>
        {showAuthLinks && (
          <nav aria-label="Account" className="ml-auto flex items-center gap-2">
            <Link
              to="/auth"
              className="rounded-full px-4 py-2 text-[15px] font-medium text-ink-2 transition-colors duration-250 ease-pop hover:bg-ink/6 hover:text-ink"
            >
              Sign in
            </Link>
            <Link
              to="/app"
              className="rounded-full bg-ink px-4 py-2 text-[15px] font-medium text-surface transition-colors duration-250 ease-pop hover:bg-accent-ink"
            >
              Open app
            </Link>
          </nav>
        )}
      </header>
    </>
  )
}
