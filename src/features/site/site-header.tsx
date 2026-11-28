import { Link } from '@tanstack/react-router'
import { Button, SparkMark } from '#/components'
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
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-brand-ink focus:shadow-pop"
      >
        Skip to main content
      </a>
      <header className="mx-auto flex h-[72px] w-full max-w-[1200px] items-center px-5 md:px-8">
        <Link to="/" className="flex items-center gap-2.5 rounded-md" translate="no">
          <span className="flex size-9 items-center justify-center rounded-md bg-primary">
            <SparkMark size={24} />
          </span>
          <span className="font-display text-[21px] font-bold tracking-[-0.02em] text-foreground">
            {APP_NAME}
          </span>
        </Link>
        {showAuthLinks && (
          <nav aria-label="Account" className="ml-auto flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link to="/auth">Sign in</Link>
            </Button>
            <Button asChild>
              <Link to="/app">Open app</Link>
            </Button>
          </nav>
        )}
      </header>
    </>
  )
}
