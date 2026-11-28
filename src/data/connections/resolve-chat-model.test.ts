import { describe, expect, it } from 'vitest'
import { resolveChatModel } from './resolve-chat-model'
import type { Connection } from './connection'

const connection = (id: string): Connection => ({
  id,
  provider: 'openrouter',
  label: id,
  baseUrl: 'https://openrouter.ai/api/v1',
  secret: { iv: 'iv', ct: 'ct' },
  createdAt: '2026-11-28T00:00:00.000Z',
})

describe('resolveChatModel', () => {
  it('is ready when the connection exists and a model is chosen', () => {
    const result = resolveChatModel({ connectionId: 'b', modelId: 'm' }, [connection('a'), connection('b')])
    expect(result).toMatchObject({ status: 'ready', modelId: 'm', connection: { id: 'b' } })
  })

  it('reports why it is not ready', () => {
    expect(resolveChatModel({ connectionId: 'a', modelId: 'm' }, [])).toEqual({ status: 'no-connections' })
    expect(resolveChatModel(null, [connection('a')])).toEqual({ status: 'no-model' })
    expect(resolveChatModel({ connectionId: 'gone', modelId: 'm' }, [connection('a')])).toEqual({
      status: 'missing-connection',
    })
  })
})
