import { useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { cn } from 'cn'
import { useIsMobile } from '#/hooks'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from './ui'

/** One selectable row: `value` is reported back, `label` is what the user sees and searches. */
export type ComboboxOption = { value: string; label: string }

/**
 * A searchable select that adapts to the screen (spec 24): on desktop it opens a popover with
 * a search box above the list; on phones the same list opens in a bottom drawer, with big
 * touch targets and no auto-focused input (focus would pop the keyboard over the list).
 * Both variants share one field-styled trigger that mirrors `SelectTrigger` so it reads as a
 * form control inside `Field` layouts (Cirrune, spec 10). Purely presentational: callers own
 * the options and the selected value.
 *
 * @param title - accessible name for the trigger and the mobile drawer's heading.
 * @param footer - optional content pinned under the list. It sits outside the filtered
 *   command region, so it stays reachable while a search hides every option (this is where
 *   ModelPicker keeps its "type a custom model" escape hatch).
 */
export function ResponsiveCombobox(props: {
  id: string
  title: string
  value: string
  onValueChange: (value: string) => void
  options: Array<ComboboxOption>
  placeholder?: string
  searchPlaceholder?: string
  emptyMessage?: string
  disabled?: boolean
  footer?: ReactNode
}) {
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const selected = props.options.find((option) => option.value === props.value)

  const pick = (value: string) => {
    props.onValueChange(value)
    setOpen(false)
  }

  const trigger = (
    <button
      type="button"
      id={props.id}
      role="combobox"
      aria-expanded={open}
      aria-label={props.title}
      disabled={props.disabled}
      className="flex h-11 w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-background py-2 pr-3 pl-3.5 text-left text-base whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:hover:bg-input/50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
    >
      <span className={cn('truncate', !selected && 'text-muted-foreground')}>
        {selected?.label ?? (props.value || props.placeholder || 'Select…')}
      </span>
      <ChevronDownIcon aria-hidden className="opacity-50" />
    </button>
  )

  const picker = (
    <Command>
      <CommandInput placeholder={props.searchPlaceholder ?? 'Search…'} />
      <CommandList className={isMobile ? 'max-h-[46dvh]' : undefined}>
        <CommandEmpty>{props.emptyMessage ?? 'No matches.'}</CommandEmpty>
        <CommandGroup>
          {props.options.map((option) => (
            <CommandItem
              key={option.value}
              value={option.value}
              keywords={[option.label]}
              data-checked={option.value === props.value}
              onSelect={() => pick(option.value)}
            >
              <span className="truncate">{option.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
      {props.footer ? (
        <div className="border-t border-border p-1.5">{props.footer}</div>
      ) : null}
    </Command>
  )

  // The drawer must not chase the keyboard (vaul's default shifts the sheet on input focus).
  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen} repositionInputs={false}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent aria-describedby={undefined}>
          <DrawerHeader>
            <DrawerTitle>{props.title}</DrawerTitle>
          </DrawerHeader>
          <div className="pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {picker}
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) gap-0 p-0"
      >
        {picker}
      </PopoverContent>
    </Popover>
  )
}
