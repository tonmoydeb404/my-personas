#!/usr/bin/env python3
"""
Re-applies the Cirrune restyle to the generated shadcn components (spec 10).

Run from the repo root after anything that overwrites `src/components/ui/`
(`shadcn init`, `shadcn add --overwrite`, a preset change):

    python3 .agents/scripts/restyle-shadcn-ui.py

Idempotent: an edit that is already applied is skipped, and an edit whose source
text is missing is reported (the upstream component changed; update the table).
It also fixes the generated imports to be relative, as the repo conventions require.
The theme variables in src/styles.css are NOT touched here; see spec 10.
"""
import re
import sys
from pathlib import Path

UI = Path("src/components/ui")
missing = []
applied = 0
skipped = 0


def edit(name, old, new, regex=False):
    """Replace `old` with `new` in one component file, idempotently."""
    global applied, skipped
    path = UI / name
    text = path.read_text()
    # Already applied? A replacement may contain its own search text (for example "h-full " + old),
    # so check for the new text first. An empty replacement is a removal and is never "already applied".
    if new and new in text:
        skipped += 1
        return
    if not new and not regex and old not in text:  # a removal that has already happened
        skipped += 1
        return
    if regex:
        if not re.search(old, text):
            missing.append((name, old[:60]))
            return
        text = re.sub(old, new, text, count=1)
    else:
        if old not in text:
            missing.append((name, old[:60]))
            return
        text = text.replace(old, new, 1)
    path.write_text(text)
    applied += 1


# Imports between generated files are relative (conventions: no deep alias imports).
for file in UI.glob("*.tsx"):
    text = file.read_text()
    fixed = re.sub(r'from "#/components/ui/([a-z-]+)(\.tsx)?"', r'from "./\1"', text)
    if fixed != text:
        file.write_text(fixed)
        applied += 1

# Button: pill shape, larger type, brand hover, Cirrune size scale.
edit("button.tsx", "rounded-lg border border-transparent bg-clip-padding text-sm font-medium",
     "rounded-full border border-transparent bg-clip-padding text-[15.5px] font-semibold")
edit("button.tsx", "active:not-aria-[haspopup]:translate-y-px", "active:scale-[0.98]")
edit("button.tsx", "hover:bg-primary/80\"", "hover:bg-brand-ink\"")
edit("button.tsx", r'destructive:\s*"(?!border-destructive/30)[^"]*"',
     'destructive:\n          "border-destructive/30 bg-background text-destructive hover:bg-destructive/10 focus-visible:border-destructive/40 focus-visible:ring-destructive/20"',
     regex=True)
edit("button.tsx", 'link: "text-primary underline-offset-4 hover:underline"',
     'link: "text-brand-ink underline-offset-4 hover:underline"')
button = (UI / "button.tsx").read_text()
if 'default:\n          "h-11 gap-2 px-6' not in button:
    a = button.index("      size: {")
    b = button.index("    defaultVariants")
    button = button[:a] + '''      size: {
        default:
          "h-11 gap-2 px-6 has-data-[icon=inline-end]:pr-5 has-data-[icon=inline-start]:pl-5",
        xs: "h-7 gap-1 px-3 text-[13px] has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-9 gap-1.5 px-4 text-[14.5px] has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5 [&_svg:not([class*='size-'])]:size-4",
        lg: "h-12 gap-2 px-8 text-[17px] has-data-[icon=inline-end]:pr-6 has-data-[icon=inline-start]:pl-6",
        icon: "size-9 [&_svg:not([class*='size-'])]:size-[18px]",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-4",
        "icon-sm": "size-8 [&_svg:not([class*='size-'])]:size-[18px]",
        "icon-lg": "size-10",
      },
    },
''' + button[b:]
    (UI / "button.tsx").write_text(button)
    applied += 1
edit("button.tsx", "[&_svg:not([class*='size-'])]:size-4\",\n  {", "[&_svg:not([class*='size-'])]:size-5\",\n  {")

# Touch screens (spec 16): icon buttons grow to the 44px minimum under a coarse pointer.
edit("button.tsx", 'icon: "size-9 [&_svg:not([class*=\'size-\'])]:size-[18px]"',
     'icon: "size-9 pointer-coarse:size-11 [&_svg:not([class*=\'size-\'])]:size-[18px]"')
edit("button.tsx", '"icon-sm": "size-8 [&_svg:not([class*=\'size-\'])]:size-[18px]"',
     '"icon-sm": "size-8 pointer-coarse:size-10 [&_svg:not([class*=\'size-\'])]:size-[18px]"')
edit("button.tsx", '"icon-lg": "size-10"', '"icon-lg": "size-10 pointer-coarse:size-11"')
edit("button.tsx", '"icon-xs": "size-7 [&_svg:not([class*=\'size-\'])]:size-4"',
     '"icon-xs": "size-7 pointer-coarse:size-9 [&_svg:not([class*=\'size-\'])]:size-4"')
edit("input-group.tsx", '"icon-sm": "size-8 p-0 has-[>svg]:p-0"', '"icon-sm": "size-8 pointer-coarse:size-10 p-0 has-[>svg]:p-0"')

# Inputs: 44px, 16px type, white fill.
edit("input.tsx", "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base",
     "h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3.5 py-2 text-base")
edit("input.tsx", "md:text-sm", "md:text-base")
edit("textarea.tsx", "min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base",
     "min-h-24 w-full rounded-lg border border-input bg-background px-3.5 py-3 text-base")
edit("textarea.tsx", "md:text-sm", "md:text-base")
edit("select.tsx", "rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap",
     "h-11 rounded-lg border border-input bg-background py-2 pr-3 pl-3.5 text-base whitespace-nowrap")
edit("select.tsx", r"data-\[size=default\]:h-8", "data-[size=default]:h-11", regex=True)
edit("select.tsx", r"data-\[size=sm\]:h-7", "data-[size=sm]:h-9", regex=True)
edit("select.tsx", "gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm outline-hidden",
     "gap-1.5 rounded-md py-2.5 pr-9 pl-2.5 text-[15px] outline-hidden")
edit("checkbox.tsx", "size-4 shrink-0 items-center justify-center rounded-[4px]",
     "size-5 shrink-0 items-center justify-center rounded-md")
edit("checkbox.tsx", "[&>svg]:size-3.5", "[&>svg]:size-4")
edit("input-group.tsx", "relative flex h-8 w-full min-w-0 items-center rounded-lg border border-input",
     "relative flex h-11 w-full min-w-0 items-center rounded-lg border border-input")
edit("input-group.tsx", "gap-2 py-1.5 text-sm font-medium text-muted-foreground select-none",
     "gap-2 py-1.5 text-[15px] font-medium text-muted-foreground select-none")
edit("input-group.tsx", "flex-1 rounded-none border-0 bg-transparent shadow-none ring-0",
     "h-full flex-1 rounded-none border-0 bg-transparent shadow-none ring-0")

# Labels and fields.
edit("label.tsx", "flex items-center gap-2 text-sm leading-none font-medium",
     "flex items-center gap-2 text-[15px] leading-none font-medium")
edit("field.tsx", "data-[variant=label]:text-sm data-[variant=legend]:text-base",
     "data-[variant=label]:text-[15px] data-[variant=legend]:text-base")
edit("field.tsx", "text-left text-sm leading-normal font-normal text-muted-foreground",
     "text-left text-[13.5px] leading-normal font-normal text-muted-foreground")
edit("field.tsx", "text-sm font-normal text-destructive", "text-[14.5px] font-normal text-destructive")

# Cards, alerts, badges.
edit("card.tsx", "rounded-xl bg-card py-(--card-spacing) text-sm text-card-foreground ring-1 ring-foreground/10 [--card-spacing:--spacing(4)]",
     "rounded-[18px] border bg-card py-(--card-spacing) text-[15px] text-card-foreground [--card-spacing:--spacing(5)] md:[--card-spacing:--spacing(6)]")
edit("card.tsx", "text-base leading-snug font-medium group-data-[size=sm]/card:text-sm",
     "text-[19px] leading-snug font-semibold tracking-[-0.01em] group-data-[size=sm]/card:text-base")
edit("card.tsx", 'className={cn("text-sm text-muted-foreground", className)}',
     'className={cn("text-[15px] leading-relaxed text-muted-foreground", className)}')
edit("alert.tsx", "rounded-lg border px-2.5 py-2 text-left text-sm", "rounded-xl border px-4 py-3 text-left text-[15px]")
edit("badge.tsx", "h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium",
     "h-[21px] min-w-[21px] w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-1.5 py-0 text-xs font-semibold")

# List rows and filter chips.
edit("item.tsx", "rounded-lg border text-sm transition-colors", "rounded-[10px] border text-[15px] transition-colors")
edit("item.tsx", 'default: "gap-2.5 px-3 py-2.5",\n        sm: "gap-2.5 px-3 py-2.5",',
     'default: "gap-4 px-3.5 py-3",\n        sm: "gap-3 px-3.5 py-2.5",')
edit("item.tsx", 'muted: "border-transparent bg-muted/50"', 'muted: "border-transparent bg-muted"')
edit("item.tsx", "text-sm leading-snug font-medium underline-offset-4",
     "text-[16.5px] leading-snug font-medium tracking-[-0.005em] underline-offset-4")
edit("item.tsx", "line-clamp-2 text-left text-sm leading-normal font-normal",
     "line-clamp-2 text-left text-[15px] leading-normal font-normal")
edit("toggle.tsx", "gap-1 rounded-lg text-sm font-medium whitespace-nowrap", "gap-1.5 rounded-full text-[15px] font-medium whitespace-nowrap")
edit("toggle.tsx", "data-[state=on]:bg-muted", "data-[state=on]:bg-brand-soft data-[state=on]:text-brand-ink")
edit("toggle.tsx", "aria-pressed:bg-muted", "aria-pressed:bg-brand-soft")
edit("toggle.tsx", 'outline: "border border-input bg-transparent hover:bg-muted"',
     'outline: "border border-border bg-background hover:bg-muted data-[state=on]:border-transparent"')
edit("toggle.tsx", '"h-8 min-w-8 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2"',
     '"h-9 min-w-9 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3"')
edit("toggle.tsx", "h-7 min-w-7 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem]", "h-[29px] min-w-[29px] px-[13px] text-[15px]")
edit("toggle.tsx", "h-9 min-w-9 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
     "h-11 min-w-11 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4")

# Overlays.
edit("tooltip.tsx", "rounded-md bg-foreground px-3 py-1.5 text-xs text-background",
     "rounded-md bg-foreground px-3 py-1.5 text-[13px] text-background")
for name in ("dialog.tsx", "drawer.tsx"):
    edit(name, "bg-black/10", "bg-foreground/45")
    edit(name, "supports-backdrop-filter:backdrop-blur-xs ", "")
edit("dialog.tsx", "gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-sm",
     "gap-5 rounded-[22px] bg-popover p-6 text-[15px] text-popover-foreground shadow-[0_30px_70px_-20px_rgba(18,32,31,0.5),0_2px_8px_rgba(18,32,31,0.12)] duration-100 outline-none md:p-8 sm:max-w-[480px]")
edit("dialog.tsx", r'"(?:font-heading )?text-base leading-none font-medium"',
     '"font-display text-[1.6rem] leading-tight font-bold tracking-[-0.02em]"', regex=True)
edit("dialog.tsx", "text-sm text-muted-foreground *:[a]:underline", "text-[15px] text-muted-foreground *:[a]:underline")
edit("drawer.tsx", "data-[vaul-drawer-direction=bottom]:rounded-t-xl", "data-[vaul-drawer-direction=bottom]:rounded-t-[22px]")
edit("drawer.tsx", "data-[vaul-drawer-direction=bottom]:max-h-[80vh]", "data-[vaul-drawer-direction=bottom]:max-h-[92dvh]")
edit("drawer.tsx", "bg-popover text-sm text-popover-foreground", "bg-popover text-[15px] text-popover-foreground")
edit("drawer.tsx", "flex flex-col gap-0.5 p-4 group-data-[vaul-drawer-direction=bottom]/drawer-content:text-center group-data-[vaul-drawer-direction=top]/drawer-content:text-center md:gap-0.5 md:text-left",
     "flex flex-col gap-1 p-6 pb-3 text-left")
edit("drawer.tsx", r'"(?:font-heading )?text-base font-medium text-foreground"',
     '"font-display text-2xl leading-tight font-bold tracking-[-0.02em] text-foreground"', regex=True)
edit("empty.tsx", "text-sm font-medium tracking-tight", "text-xl font-medium tracking-tight")
edit("empty.tsx", "text-sm/relaxed text-muted-foreground", "text-[15px]/relaxed text-muted-foreground")
edit("empty.tsx", "max-w-sm min-w-0 flex-col items-center gap-2.5 text-sm text-balance",
     "max-w-sm min-w-0 flex-col items-center gap-2.5 text-[15px] text-balance")
edit("empty.tsx", "flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted",
     "flex size-14 shrink-0 items-center justify-center rounded-2xl bg-muted")

# Chat primitives.
edit("message.tsx", "relative flex w-full min-w-0 gap-2 text-sm data-[align=end]", "relative flex w-full min-w-0 gap-2 text-base data-[align=end]")
edit("marker.tsx", "gap-2 text-left text-sm text-muted-foreground", "gap-2 text-left text-[13.5px] text-muted-foreground")
edit("bubble.tsx", "rounded-xl border border-transparent px-3 py-2 text-sm leading-relaxed",
     "rounded-[10px] border border-transparent px-3 py-2 text-[16.5px] leading-[1.38] tracking-[-0.004em] shadow-soft")
edit("bubble.tsx", r'tinted:\s*"(?!\*:data-\[slot=bubble-content\]:bg-bubble-out)[^"]*"',
     'tinted:\n          "*:data-[slot=bubble-content]:bg-bubble-out *:data-[slot=bubble-content]:text-foreground"', regex=True)
edit("bubble.tsx", r'outline:\s*"(?!\*:data-\[slot=bubble-content\]:border-transparent)[^"]*"',
     'outline:\n          "*:data-[slot=bubble-content]:border-transparent *:data-[slot=bubble-content]:bg-card *:data-[slot=bubble-content]:text-card-foreground"',
     regex=True)

print(f"applied {applied}, already applied {skipped}")
if missing:
    print("NOT FOUND (upstream changed; update this script):")
    for name, snippet in missing:
        print(f"  {name}: {snippet}")
    sys.exit(1)
