import type { ReactNode } from 'react'

/** A titled section of the settings page. */
export function SettingsCard({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-[18px] border border-line bg-surface p-5 md:p-6">
      <h2 className="m-0 text-[19px] font-semibold tracking-[-0.01em]">{title}</h2>
      {description && <p className="mt-1.5 mb-0 text-[15px] leading-relaxed text-ink-3 text-pretty">{description}</p>}
      <div className="mt-5 flex flex-col gap-4">{children}</div>
    </section>
  )
}
