import { createFileRoute } from '@tanstack/react-router'
import { LandingPage } from '#/features/landing'
import { APP_NAME, publicPageHead, TAGLINE } from '#/lib'

const description =
  'Write a persona once, then message them like anyone in your phone. Bring your own API key, and your chats sync everywhere.'

export const Route = createFileRoute('/')({
  head: () => publicPageHead({ title: `${APP_NAME}: ${TAGLINE}`, description, path: '/' }),
  component: LandingPage,
})
