/** Identifies a kind of AI service. Defined in code (architecture section 7). */
export type ProviderId =
  'openrouter' | 'xai' | 'groq' | 'azure' | 'openai-compatible'

/** How a provider authenticates and what the settings form must collect. */
export type ProviderDefinition = {
  id: ProviderId
  name: string
  /** Where to get a key, shown as help text. */
  keyHelp: string
  /** Fixed API base URL, or `null` when the user supplies it. */
  baseUrl: string | null
  /** Placeholder shown when the user must supply the base URL. */
  baseUrlPlaceholder?: string
  /** HTTP header that carries the key. */
  authHeader: 'authorization' | 'api-key'
  /** Whether the key can be checked from the browser without spending tokens. */
  canCheckKey: boolean
  /**
   * Whether chat requests to this provider can attach web-search options (spec 20). The
   * actual body fields live in `webSearchProviderOptions` (lib/personas).
   */
  webSearch?: boolean
}

/** Outcome of checking a key against a provider. */
export type ConnectionCheck =
  | { status: 'ok' }
  | { status: 'invalid-key'; message: string }
  | { status: 'unreachable'; message: string }
  | { status: 'unchecked'; message: string }
