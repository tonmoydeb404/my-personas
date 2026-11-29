/**
 * The composer's emoji button and panel (spec 33). The grid, search, categories, skin tones and
 * Unicode data come from `frimousse` (the headless picker shadcn's emoji picker is built on),
 * so emoji are native characters with no hand-kept list; this file only styles it with the
 * app's tokens inside the shadcn `Popover`.
 */
import { SmileIcon } from 'lucide-react'
import { EmojiPicker as Frimousse } from 'frimousse'
import { InputGroupButton, Popover, PopoverContent, PopoverTrigger } from '#/components'

type EmojiPickerProps = {
  /** Called with the picked native emoji; the panel stays open so several can be added. */
  onSelect: (emoji: string) => void
  /** Called when the panel closes, so the composer can take focus back. */
  onClose?: () => void
}

export function EmojiPicker({ onSelect, onClose }: EmojiPickerProps) {
  return (
    <Popover onOpenChange={(open) => !open && onClose?.()}>
      <PopoverTrigger asChild>
        <InputGroupButton variant="ghost" size="icon-sm" aria-label="Emoji" className="rounded-full">
          <SmileIcon />
        </InputGroupButton>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="w-80 gap-0 p-0"
        // Focus goes to the search field; the composer reclaims it from `onClose`.
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <Frimousse.Root
          className="isolate flex h-80 w-full flex-col"
          onEmojiSelect={({ emoji }) => onSelect(emoji)}
        >
          <Frimousse.Search
            aria-label="Search emoji"
            placeholder="Search emoji…"
            className="m-2 h-9 rounded-full border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
          <Frimousse.Viewport className="relative flex-1 outline-hidden">
            <Frimousse.Loading className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
              Loading…
            </Frimousse.Loading>
            <Frimousse.Empty className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
              No emoji found
            </Frimousse.Empty>
            <Frimousse.List
              className="select-none pb-2"
              components={{
                CategoryHeader: ({ category, ...props }) => (
                  <div className="bg-popover px-3 pt-3 pb-1.5 text-xs font-medium text-muted-foreground" {...props}>
                    {category.label}
                  </div>
                ),
                Row: ({ children, ...props }) => (
                  <div className="scroll-my-1.5 px-1.5" {...props}>
                    {children}
                  </div>
                ),
                Emoji: ({ emoji, ...props }) => (
                  <button
                    type="button"
                    className="flex size-9 items-center justify-center rounded-md text-xl data-[active]:bg-accent"
                    {...props}
                  >
                    {emoji.emoji}
                  </button>
                ),
              }}
            />
          </Frimousse.Viewport>
        </Frimousse.Root>
      </PopoverContent>
    </Popover>
  )
}
