/**
 * Appwrite project configuration.
 *
 * Endpoint and project ID are public client values read from Vite env vars
 * (see `.env.example`). The database and table IDs mirror `appwrite.config.json`,
 * which is the source of truth for the schema (spec 04, architecture section 5).
 */

function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing ${name}. Copy .env.example to .env and fill it in.`,
    )
  }
  return value
}

export const appwriteConfig = {
  endpoint: requireEnv(
    'VITE_APPWRITE_ENDPOINT',
    import.meta.env.VITE_APPWRITE_ENDPOINT,
  ),
  projectId: requireEnv(
    'VITE_APPWRITE_PROJECT_ID',
    import.meta.env.VITE_APPWRITE_PROJECT_ID,
  ),
  databaseId: 'main',
  /** Storage bucket for persona avatars (spec 22); defined in `appwrite.config.json`. */
  avatarBucketId: 'avatars',
} as const

/** Table IDs in the `main` database. Keep in sync with `appwrite.config.json`. */
export const TABLES = {
  profiles: 'profiles',
  providerConfigs: 'provider_configs',
  personas: 'personas',
  chats: 'chats',
  messages: 'messages',
  summaries: 'summaries',
  memories: 'memories',
  styleCards: 'style_cards',
} as const
