import { Link } from '@tanstack/react-router'
import { Button } from '#/components'
import { APP_NAME } from '#/lib'

/** Footer shared by the landing and legal pages. Links to the legal pages. */
export function SiteFooter() {
  return (
    <footer className="border-t bg-background pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 py-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between md:px-8">
        <p className="m-0" translate="no">
          © 2026 {APP_NAME}
        </p>
        <nav aria-label="Legal" className="-ml-4 flex gap-1 sm:ml-0 sm:gap-2">
          <Button asChild variant="link" size="sm" className="text-muted-foreground pointer-coarse:h-11">
            <Link to="/privacy">Privacy Policy</Link>
          </Button>
          <Button asChild variant="link" size="sm" className="text-muted-foreground pointer-coarse:h-11">
            <Link to="/terms">Terms of Service</Link>
          </Button>
        </nav>
      </div>
    </footer>
  )
}
