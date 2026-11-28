import type { ReactNode } from 'react'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle, Spinner } from './ui'

/**
 * Full-pane message for loading, error and not-found states. Unlike EmptyPane it shows on mobile
 * too, since these states can occur at any screen size.
 *
 * @param loading - show a spinner (use with a title like "Loading…").
 */
export function StatusPane({
  title,
  body,
  action,
  loading = false,
}: {
  title: string
  body?: string
  action?: ReactNode
  loading?: boolean
}) {
  return (
    <section role="status" className="wallpaper flex min-w-0 flex-1 items-center justify-center px-6">
      <Empty className="max-w-sm flex-none">
        <EmptyHeader>
          {loading && <Spinner className="size-6" />}
          <EmptyTitle>{title}</EmptyTitle>
          {body && <EmptyDescription>{body}</EmptyDescription>}
        </EmptyHeader>
        {action && <EmptyContent>{action}</EmptyContent>}
      </Empty>
    </section>
  )
}
