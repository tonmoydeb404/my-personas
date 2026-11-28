import { createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '#/components/site-chrome'
import { APP_NAME, CONTACT_EMAIL, LEGAL_UPDATED } from '#/lib/brand'

export const Route = createFileRoute('/privacy')({
  head: () => ({ meta: [{ title: `Privacy Policy · ${APP_NAME}` }] }),
  component: Privacy,
})

function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated={LEGAL_UPDATED}>
      <section>
        <p>
          {APP_NAME} lets you create AI personas and chat with them. This policy explains what we
          collect, why, and the choices you have. We keep it short because we collect little.
        </p>
      </section>

      <section>
        <h2>What we collect</h2>
        <ul>
          <li>
            <strong>Account details.</strong> When you sign in with Google, we receive your name,
            email address, and profile picture.
          </li>
          <li>
            <strong>Your content.</strong> The personas you create (names, instructions, avatars)
            and the chats you have with them, so they can sync across your devices.
          </li>
          <li>
            <strong>Provider settings.</strong> The AI provider and model you choose, and the API
            key you supply for it.
          </li>
          <li>
            <strong>Technical data.</strong> A session cookie that keeps you signed in, plus
            standard server logs such as IP address and browser type.
          </li>
        </ul>
      </section>

      <section>
        <h2>How we use it</h2>
        <p>
          We use this information only to run the service: to sign you in, to store and sync your
          personas and chats, and to keep the app secure. We don’t sell your data, and we don’t
          use it for advertising.
        </p>
      </section>

      <section>
        <h2>AI providers and your API key</h2>
        <p>
          {APP_NAME} is bring-your-own-key. When you send a message, your chat is sent to the AI
          provider you selected (for example OpenAI, Anthropic, or Google), using the key you
          provided. That provider processes your messages under its own terms and privacy policy,
          and bills your account directly. We recommend reading their policies before you chat.
        </p>
        <p>
          Your API key is used only to make requests to your chosen provider. Never share a key
          that you aren’t comfortable using with this app, and revoke it with your provider at any
          time.
        </p>
      </section>

      <section>
        <h2>Where your data lives</h2>
        <p>
          We store your account and content with Appwrite, our backend provider. Google handles
          sign-in. These providers process data on our behalf to deliver the service.
        </p>
      </section>

      <section>
        <h2>Cookies</h2>
        <p>
          We use only the cookies needed to keep you signed in. We don’t use advertising or
          cross-site tracking cookies.
        </p>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>Edit or delete any persona or chat from within the app.</li>
          <li>
            Ask us to delete your account and all associated data by emailing{' '}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </li>
          <li>Request a copy of your data at the same address.</li>
        </ul>
      </section>

      <section>
        <h2>Children</h2>
        <p>{APP_NAME} isn’t intended for anyone under 13, and we don’t knowingly collect their data.</p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>
          If we change this policy, we’ll update the date at the top. For significant changes, we’ll
          tell you in the app.
        </p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>
          Questions about privacy? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </section>
    </LegalPage>
  )
}
