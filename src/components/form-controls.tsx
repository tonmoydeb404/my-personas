import type { ReactNode } from 'react'

/**
 * Shared form look: input and button styles, a labelled field and an inline error.
 * Used by the settings, vault and onboarding forms so they stay consistent.
 */
export const fieldClass =
  'w-full rounded-md border border-line bg-surface px-3.5 py-3 text-[16px] text-ink outline-none transition-colors duration-250 ease-pop placeholder:text-ink-3 focus:border-accent focus:outline-2 focus:outline-accent/30'

export const primaryButton =
  'rounded-full bg-accent px-6 py-2.5 text-[15.5px] font-semibold text-[#f4fbfa] transition duration-250 ease-pop hover:bg-accent-ink active:scale-[0.98] disabled:opacity-60'

export const secondaryButton =
  'rounded-full border border-line bg-surface px-5 py-2.5 text-[15.5px] font-medium text-ink transition duration-250 ease-pop hover:bg-hover active:scale-[0.98] disabled:opacity-60'

export const dangerButton =
  'rounded-full border border-[#e8c3cd] bg-surface px-5 py-2.5 text-[15.5px] font-medium text-[#9c3f5c] transition duration-250 ease-pop hover:bg-[#fbeff2] active:scale-[0.98] disabled:opacity-60'

/** A labelled form control. The label wraps the control so the whole row is clickable. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-2 text-[15px] font-medium">
      {label}
      {children}
      {hint && <span className="text-[13.5px] font-normal text-ink-3">{hint}</span>}
    </label>
  )
}

/** Inline error, announced to screen readers. */
export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="m-0 text-[14.5px] text-[#9c3f5c]">
      {children}
    </p>
  )
}
