import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { SparkMark } from './icons'
import { APP_NAME } from '#/lib/brand'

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

export function SiteFooter() {
  const link =
    'rounded-sm text-ink-2 underline-offset-4 transition-colors duration-250 ease-pop hover:text-ink hover:underline'
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 py-7 text-[14.5px] text-ink-3 sm:flex-row sm:items-center sm:justify-between md:px-8">
        <p className="m-0" translate="no">
          © 2026 {APP_NAME}
        </p>
        <nav aria-label="Legal" className="flex gap-6">
          <Link to="/privacy" className={link}>
            Privacy Policy
          </Link>
          <Link to="/terms" className={link}>
            Terms of Service
          </Link>
        </nav>
      </div>
    </footer>
  )
}

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string
  updated: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <div className="wallpaper">
        <SiteHeader />
      </div>
      <main id="main" className="mx-auto w-full max-w-[720px] flex-1 px-5 py-14 md:px-8 md:py-20">
        <h1 className="font-display m-0 text-[clamp(2.2rem,5vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.03em] text-balance">
          {title}
        </h1>
        <p className="mt-3 text-[15px] text-ink-3">Last updated {updated}</p>
        <div className="mt-10 space-y-9 text-[16.5px] leading-[1.65] text-ink-2 [&_a]:text-accent-ink [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:text-ink [&_li]:mt-1.5 [&_p+p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
