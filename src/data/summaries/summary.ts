/** The rolling summary of one chat (architecture section 5). Mirrors the `summaries` table. */
export type Summary = {
  id: string
  chatId: string
  /** The last message id already covered by `text`; everything after it is unsummarised. */
  upToMessageId: string
  text: string
  tokens: number
  /** Bumped on every merge; informational. */
  version: number
  createdAt: string
}
