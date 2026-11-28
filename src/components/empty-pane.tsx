import type { ReactNode } from 'react'
import { SparkMark } from './icons'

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
    <section className="wallpaper hidden min-w-0 flex-1 flex-col items-center justify-center gap-4 px-6 md:flex">
      <span className="flex size-16 items-center justify-center rounded-[20px] bg-accent shadow-pop">
        <SparkMark size={40} />
      </span>
      <div className="text-center">
        <h2 className="m-0 text-xl font-medium text-balance">{title}</h2>
        <p className="mx-auto mt-1.5 max-w-[34ch] text-[15px] text-ink-3 text-pretty">{body}</p>
      </div>
      {action}
    </section>
  )
}
