import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'

/**
 * A modal dialog that is a centered card on desktop and a bottom drawer on phones
 * (the layout switch is CSS; see `.app-dialog` in styles.css).
 *
 * Built on the native `<dialog>` opened with `showModal()`, so the browser provides the
 * inert page, focus containment, top layer and focus handling (modern-web-guidance `dialog`
 * guide). Do not add a focus trap, `role` or `aria-modal`.
 *
 * @param title - the dialog's heading; also its accessible name.
 * @param onClose - when given, Esc closes the dialog and calls this. When omitted the dialog is
 *   *required*: Esc is blocked, and if a browser closes it anyway (repeated Esc without user
 *   activation can bypass `preventDefault`) it is reopened immediately.
 */
export function ResponsiveDialog({
  title,
  onClose,
  children,
}: {
  title: string
  onClose?: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const required = !onClose

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => {
      if (dialog?.open) dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="app-dialog"
      // `closedby` is newer than @types/react, so it is spread as an untyped attribute.
      {...({ closedby: required ? 'none' : 'closerequest' } as object)}
      onCancel={(event) => {
        if (required) event.preventDefault()
      }}
      onClose={() => {
        if (required) {
          const dialog = ref.current
          if (dialog && !dialog.open && dialog.isConnected) dialog.showModal()
        } else {
          onClose()
        }
      }}
    >
      <div className="flex flex-col gap-5 p-6 md:p-8">
        <h1 id={titleId} className="font-display m-0 text-[1.6rem] leading-tight font-bold tracking-[-0.02em] text-balance">
          {title}
        </h1>
        {children}
      </div>
    </dialog>
  )
}
