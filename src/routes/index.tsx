import { createFileRoute } from '@tanstack/react-router'
import { LandingPage } from '#/features/landing'
import { APP_NAME, TAGLINE } from '#/lib'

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
  component: LandingPage,
})
