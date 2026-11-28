import { Link } from '@tanstack/react-router'
import { Button } from '#/components'
import { SiteFooter, SiteHeader } from '#/features/site'
import { TAGLINE } from '#/lib'

/** Public home page: a centered hero with the primary call to action. */
export function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="wallpaper flex flex-1 flex-col">
        <SiteHeader />
        <main
          id="main"
          className="mx-auto flex w-full max-w-[860px] flex-1 flex-col items-center justify-center px-5 pt-8 pb-24 text-center md:px-8"
        >
          <h1 className="m-0 max-w-[13ch] font-display text-[clamp(3.1rem,9vw,6.4rem)] leading-[0.94] font-bold tracking-[-0.04em] text-balance text-foreground">
            {TAGLINE}
          </h1>
          <p className="mt-7 max-w-[46ch] text-[clamp(1.05rem,2vw,1.3rem)] leading-[1.55] text-pretty text-muted-foreground">
            Write a persona once. A coach, an editor, a late-night sounding board. Then message
            them like anyone else in your phone, across as many chats as you like.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-4">
            <Button asChild size="lg">
              <Link to="/auth">Start chatting</Link>
            </Button>
            <Button asChild variant="link" size="lg" className="text-foreground">
              <Link to="/auth">I already have an account</Link>
            </Button>
          </div>
          <p className="mt-7 max-w-[44ch] text-[15px] leading-relaxed text-muted-foreground">
            Bring your own API key. You pay your AI provider directly, and nobody marks it up.
          </p>
        </main>
      </div>
      <SiteFooter />
    </div>
  )
}
