import type { ReactNode } from 'react'
import { useIsMobile } from '#/hooks'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from './ui'

/**
 * A modal that is a centered dialog on desktop and a bottom drawer on phones (shadcn `Dialog`
 * and `Drawer`, spec 10). Mount it to show it, unmount it to hide it.
 *
 * @param title - the heading; also the accessible name.
 * @param description - optional supporting line under the title.
 * @param onClose - when given, Esc, an outside click (and on desktop a close button) dismiss it.
 *   When omitted the modal is *required*: nothing dismisses it, so the user must finish what it asks.
 */
export function ResponsiveDialog({
  title,
  description,
  onClose,
  children,
}: {
  title: string
  description?: string
  onClose?: () => void
  children: ReactNode
}) {
  const isMobile = useIsMobile()
  const required = !onClose

  // A required modal ignores every way of dismissing it.
  const block = (event: Event) => {
    if (required) event.preventDefault()
  }
  const handleOpenChange = (open: boolean) => {
    if (!open) onClose?.()
  }

  if (isMobile) {
    return (
      <Drawer open dismissible={!required} onOpenChange={handleOpenChange}>
        <DrawerContent
          onEscapeKeyDown={block}
          onPointerDownOutside={block}
          onInteractOutside={block}
          aria-describedby={description ? undefined : undefined}
        >
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            {description && <DrawerDescription>{description}</DrawerDescription>}
          </DrawerHeader>
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-6 pb-[max(2rem,env(safe-area-inset-bottom))]">{children}</div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={!required}
        onEscapeKeyDown={block}
        onPointerDownOutside={block}
        onInteractOutside={block}
        aria-describedby={description ? undefined : undefined}
        className="max-h-[88dvh] overflow-y-auto overscroll-contain sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}
