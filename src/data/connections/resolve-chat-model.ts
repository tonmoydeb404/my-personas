import type { Connection } from './connection'

/** The model reference stored on a persona (kept structural to avoid depending on the personas module). */
type ModelRefLike = { connectionId: string; modelId: string } | null

/**
 * Why a persona can or cannot get a reply right now:
 *  - `ready`:           a saved connection and a model id are available
 *  - `no-connections`:  the user has not saved any provider key
 *  - `no-model`:        the persona has no model chosen
 *  - `missing-connection`: the chosen connection was deleted
 */
export type ChatModelResolution =
  | { status: 'ready'; connection: Connection; modelId: string }
  | { status: 'no-connections' }
  | { status: 'no-model' }
  | { status: 'missing-connection' }

/** Decides whether a persona's chosen model can be used with the user's saved connections. */
export function resolveChatModel(
  chatModel: ModelRefLike,
  connections: ReadonlyArray<Connection>,
): ChatModelResolution {
  if (connections.length === 0) return { status: 'no-connections' }
  if (!chatModel) return { status: 'no-model' }
  const connection = connections.find((c) => c.id === chatModel.connectionId)
  if (!connection) return { status: 'missing-connection' }
  return { status: 'ready', connection, modelId: chatModel.modelId }
}
