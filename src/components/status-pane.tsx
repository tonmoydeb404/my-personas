import type { ReactNode } from 'react'

/**
 * Full-pane message for loading, error and not-found states. Unlike EmptyPane
 * it shows on mobile too, since these states can occur at any screen size.
 */
export function StatusPane({
  title,
  body,
  action,
}: {
  title: string
  body?: string
  action?: ReactNode
}) {
  return (
    <section role="status" className="wallpaper flex min-w-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <h2 className="m-0 text-xl font-medium text-balance">{title}</h2>
      {body && <p className="m-0 max-w-[34ch] text-[15px] text-ink-3 text-pretty">{body}</p>}
      {action}
    </section>
  )
}
