import { LegalPage } from '#/features/site'
import { APP_NAME, CONTACT_EMAIL, LEGAL_UPDATED } from '#/lib'

/** Privacy Policy content. Reviewed and expanded in spec 21 (no-guardrails policy, sub-processors). */
export function PrivacyPage() {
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
          provider you selected — for example OpenRouter, xAI (Grok), Groq, Azure AI Foundry, or
          any OpenAI-compatible endpoint — using the key you provided. That provider processes
          your messages under its own terms and privacy policy, and bills your account directly.
          We recommend reading their policies before you chat.
        </p>
        <p>
          Your API key is encrypted in your browser with a passphrase that only you know,
          and only the encrypted version is stored. We can’t read it, and we can’t recover it if you
          lose access to both. It is decrypted in your browser only when you unlock your vault, and
          used only to make requests to your chosen provider. You can delete a key, or reset your
          vault, at any time, and revoke the key with your provider.
        </p>
        <p>
          Your personas, chats and memories are not encrypted this way. They are stored as readable
          text so they can sync and be searched. Memory search can also embed your memories — with
          the default setting that happens on your device; if you pick a provider embedding model,
          the memory text is sent to that provider like a chat message would be.
        </p>
      </section>

      <section>
        <h2>No content filtering from us</h2>
        <p>
          {APP_NAME} adds <strong>no content moderation, filtering, or “guardrails”</strong> of its
          own to your chats. What a persona will or won’t say is decided by the model and the
          provider <em>you</em> choose — some providers restrict certain content, others don’t, and
          that is between you and them.
        </p>
        <p>
          We take this position deliberately: the app is a space people use to explore themselves,
          and what you generate with your own key on your own time is your right and your
          responsibility. You are responsible for the content you generate and for complying with
          the laws that apply to you.
        </p>
      </section>

      <section>
        <h2>Where your data lives</h2>
        <p>
          We store your account and content with Appwrite, our backend provider. Google handles
          sign-in. When the in-browser embedding model is used, it is downloaded from the Hugging
          Face CDN, and your memories are embedded on your own device — they are not sent anywhere
          for that. These providers process data on our behalf to deliver the service.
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
