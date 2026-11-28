import type { ReactNode } from 'react'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

/**
 * Page chrome for the Privacy Policy and Terms of Service.
 * Children are plain <section> blocks; prose styling is applied here
 * so the legal pages contain only content.
 */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string
  updated: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="wallpaper">
        <SiteHeader />
      </div>
      <main id="main" className="mx-auto w-full max-w-[720px] flex-1 px-5 py-14 md:px-8 md:py-20">
        <h1 className="font-display m-0 text-[clamp(2.2rem,5vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.03em] text-balance">
          {title}
        </h1>
        <p className="mt-3 text-[15px] text-muted-foreground">Last updated {updated}</p>
        <div className="mt-10 flex flex-col gap-9 text-[16.5px] leading-[1.65] text-muted-foreground [&_a]:text-brand-ink [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:text-foreground [&_li]:mt-1.5 [&_p+p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
