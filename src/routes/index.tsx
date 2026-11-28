import { Link, createFileRoute } from '@tanstack/react-router'
import { SiteFooter, SiteHeader } from '#/components/site-chrome'
import { APP_NAME, TAGLINE } from '#/lib/brand'

const description =
  'Write a persona once, then message them like anyone in your phone. Bring your own API key, and your chats sync everywhere.'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: `${APP_NAME}: ${TAGLINE}` },
      { name: 'description', content: description },
      { property: 'og:title', content: `${APP_NAME}: ${TAGLINE}` },
      { property: 'og:description', content: description },
    ],
  }),
  component: Landing,
})

function Landing() {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="wallpaper flex flex-1 flex-col">
        <SiteHeader />
        <main
          id="main"
          className="mx-auto flex w-full max-w-[860px] flex-1 flex-col items-center justify-center px-5 pt-8 pb-24 text-center md:px-8"
        >
          <h1 className="font-display m-0 max-w-[13ch] text-[clamp(3.1rem,9vw,6.4rem)] leading-[0.94] font-bold tracking-[-0.04em] text-balance text-ink">
            {TAGLINE}
          </h1>
          <p className="mt-7 max-w-[46ch] text-[clamp(1.05rem,2vw,1.3rem)] leading-[1.55] text-ink-2 text-pretty">
            Write a persona once. A coach, an editor, a late-night sounding board. Then message
            them like anyone else in your phone, across as many chats as you like.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-4">
            <Link
              to="/auth"
              className="rounded-full bg-accent px-8 py-4 text-[17px] font-semibold text-[#f4fbfa] shadow-[0_10px_24px_-10px_rgba(15,125,118,0.7)] transition duration-250 ease-pop hover:bg-accent-ink active:scale-[0.98]"
            >
              Start chatting
            </Link>
            <Link
              to="/auth"
              className="rounded-md text-[16px] font-medium text-ink underline decoration-ink/30 underline-offset-[6px] transition-colors duration-250 ease-pop hover:decoration-ink"
            >
              I already have an account
            </Link>
          </div>
          <p className="mt-7 max-w-[44ch] text-[15px] leading-relaxed text-ink-3">
            Bring your own API key. You pay your AI provider directly, and nobody marks it up.
          </p>
        </main>
      </div>
      <SiteFooter />
    </div>
  )
}
