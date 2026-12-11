import { embedMany } from 'ai'
import { embedTexts, LOCAL_EMBEDDING_MODEL_ID, pickStaleForEmbedding } from '#/lib/memory'
import { createEmbeddingModel } from '#/lib/providers'
import type { Connection } from '../connections'
import type { Persona } from '../personas'
import type { Memory } from './memory'
import { saveMemoryEmbedding } from './memory-repository'

/**
 * The persona's embedding slot (spec 18), shared by the reply runner and the chat's on-open
 * convergence (spec 40): a provider embedding model through the connection when the persona
 * chose one, otherwise the in-browser embedder. `null` means "not available this time" —
 * embedding never blocks or fails a reply.
 */
export async function embedWithPersonaSlot(
  texts: ReadonlyArray<string>,
  params: {
    persona: Persona
    connections: ReadonlyArray<Connection>
    readApiKey: (connection: Connection) => Promise<string>
  },
): Promise<{ vectors: Array<Array<number>>; id: string } | null> {
  if (texts.length === 0) return null
  const { persona, connections, readApiKey } = params
  if (persona.embeddingModel) {
    const resolution = resolveEmbeddingSlot(persona.embeddingModel, connections)
    if (!resolution) return null
    try {
      const apiKey = await readApiKey(resolution.connection)
      const model = createEmbeddingModel({
        provider: resolution.connection.provider,
        baseUrl: resolution.connection.baseUrl,
        apiKey,
        modelId: resolution.modelId,
      })
      const { embeddings } = await embedMany({ model, values: [...texts] })
      return { vectors: embeddings, id: `conn:${resolution.connection.id}:${resolution.modelId}` }
    } catch {
      return null
    }
  }
  const vectors = await embedTexts(texts)
  return vectors ? { vectors, id: LOCAL_EMBEDDING_MODEL_ID } : null
}

/** The active embedder's id — vectors from a different maker are ignored by scoring (spec 18). */
export function embedderIdFor(persona: Persona): string {
  return persona.embeddingModel
    ? `conn:${persona.embeddingModel.connectionId}:${persona.embeddingModel.modelId}`
    : LOCAL_EMBEDDING_MODEL_ID
}

/**
 * Converges embeddings lazily (spec 18): embeds up to `cap` memories that lack a current
 * vector and stores them. A model switch just retargets this loop; mismatches are ignored
 * by scoring until redone.
 */
export async function convergeEmbeddings(params: {
  memories: ReadonlyArray<Memory>
  persona: Persona
  connections: ReadonlyArray<Connection>
  readApiKey: (connection: Connection) => Promise<string>
  cap: number
}): Promise<void> {
  const { memories, persona, connections, readApiKey, cap } = params
  const stale = pickStaleForEmbedding(memories, embedderIdFor(persona), cap)
  if (stale.length === 0) return
  const result = await embedWithPersonaSlot(
    stale.map((memory) => memory.text),
    { persona, connections, readApiKey },
  )
  if (!result || result.vectors.length !== stale.length) return
  await Promise.all(stale.map((memory, i) => saveMemoryEmbedding(memory.id, result.vectors[i], result.id)))
}

/** Resolves the persona's embedding slot against the saved connections, or `null`. */
function resolveEmbeddingSlot(
  ref: NonNullable<Persona['embeddingModel']>,
  connections: ReadonlyArray<Connection>,
): { connection: Connection; modelId: string } | null {
  const connection = connections.find((candidate) => candidate.id === ref.connectionId)
  return connection ? { connection, modelId: ref.modelId } : null
}
