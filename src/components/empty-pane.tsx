import type { ReactNode } from 'react'
import { SparkMark } from './brand-icons'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from './ui'

/**
 * Desktop-only placeholder shown in the chat area when nothing is selected.
 *
 * @param action - optional call to action (for example a button) under the text.
 */
export function EmptyPane({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <section className="wallpaper hidden min-w-0 flex-1 items-center justify-center px-6 md:flex">
      <Empty className="max-w-sm flex-none">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="size-14 rounded-2xl bg-primary text-primary-foreground">
            <SparkMark size={34} />
          </EmptyMedia>
          <EmptyTitle>{title}</EmptyTitle>
          <EmptyDescription>{body}</EmptyDescription>
        </EmptyHeader>
        {action && <EmptyContent>{action}</EmptyContent>}
      </Empty>
    </section>
  )
}
