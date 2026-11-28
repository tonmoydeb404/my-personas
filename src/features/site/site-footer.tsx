import { Link } from '@tanstack/react-router'
import { APP_NAME } from '#/lib'

const linkClass =
  'rounded-sm text-ink-2 underline-offset-4 transition-colors duration-250 ease-pop hover:text-ink hover:underline'

/** Footer shared by the landing and legal pages. Links to the legal pages. */
export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 py-7 text-[14.5px] text-ink-3 sm:flex-row sm:items-center sm:justify-between md:px-8">
        <p className="m-0" translate="no">
          © 2026 {APP_NAME}
        </p>
        <nav aria-label="Legal" className="flex gap-6">
          <Link to="/privacy" className={linkClass}>
            Privacy Policy
          </Link>
          <Link to="/terms" className={linkClass}>
            Terms of Service
          </Link>
        </nav>
      </div>
    </footer>
  )
}
