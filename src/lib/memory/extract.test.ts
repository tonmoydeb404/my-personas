import { describe, expect, it } from 'vitest'
import { buildExtractionMessages, parseMemoryOps } from './extract'

describe('buildExtractionMessages', () => {
  it('numbers the transcript and lists existing memories with ids', () => {
    const { system, prompt } = buildExtractionMessages({
      existing: [{ id: 'm1', text: 'Lives in Berlin', kind: 'fact', scope: 'user' }],
      messages: [
        { role: 'user', text: 'I got a dog!' },
        { role: 'assistant', text: 'Congrats!' },
      ],
    })
    expect(system).toContain('Output ONLY JSON')
    expect(prompt).toContain('(m1) [user/fact] Lives in Berlin')
    expect(prompt).toContain('[1] User: I got a dog!')
    expect(prompt).toContain('[2] Persona: Congrats!')
  })

  it('says when there are no existing memories', () => {
    const { prompt } = buildExtractionMessages({ existing: [], messages: [{ role: 'user', text: 'hi' }] })
    expect(prompt).toContain('(none yet)')
  })
})

describe('parseMemoryOps', () => {
  const ids = ['m1', 'm2', 'm3']

  it('parses a clean payload, mapping 1-based sources to message ids', () => {
    const ops = parseMemoryOps(
      '{"ops":[{"op":"add","text":"Has a dog.","scope":"user","kind":"fact","importance":4,"confidence":0.9,"source":2}]}',
      ids,
    )
    expect(ops).toEqual([
      { op: 'add', text: 'Has a dog.', scope: 'user', kind: 'fact', importance: 4, confidence: 0.9, sourceId: 'm2' },
    ])
  })

  it('strips markdown fences and surrounding prose', () => {
    const ops = parseMemoryOps('Sure! ```json\n{"ops":[{"op":"add","text":"Runs marathons"}]}\n```', ids)
    expect(ops).toHaveLength(1)
    expect(ops[0]).toMatchObject({ op: 'add', text: 'Runs marathons' })
  })

  it('defaults unknown kinds and scopes, clamps ranges, drops empty text and unknown sources', () => {
    const ops = parseMemoryOps(
      '{"ops":[{"op":"add","text":""},{"op":"add","text":"A","scope":"galaxy","kind":"vibe","importance":99,"confidence":7,"source":99}]}',
      ids,
    )
    expect(ops).toHaveLength(1)
    expect(ops[0]).toMatchObject({ scope: 'chat', kind: 'fact', importance: 5, confidence: 1 })
    expect(ops[0]).not.toHaveProperty('sourceId')
  })

  it('keeps update and delete ops, and drops malformed ones', () => {
    const ops = parseMemoryOps(
      '{"ops":[' +
        '{"op":"update","id":"m1","text":"Lives in Munich","importance":5},' +
        '{"op":"delete","id":"m2","replacementId":"zz"},' +
        '{"op":"update","id":"","text":"no id"},' +
        '{"op":"delete"},' +
        '{"op":"add"}' +
        ']}',
      ids,
    )
    expect(ops).toEqual([
      { op: 'update', id: 'm1', text: 'Lives in Munich', kind: 'fact', importance: 5, confidence: 0.7 },
      { op: 'delete', id: 'm2', replacementId: 'zz' },
    ])
  })

  it('caps the ops and dedupes identical adds', () => {
    const add = '{"op":"add","text":"Same fact"}'
    const many = Array.from({ length: 20 }, (_, i) => `{"op":"add","text":"Fact ${i}"}`).join(',')
    const ops = parseMemoryOps(`{"ops":[${add},${add},${many}]}`, ids)
    expect(ops).toHaveLength(12)
    expect(ops.filter((o) => o.op === 'add' && o.text === 'Same fact')).toHaveLength(1)
  })

  it('returns nothing for garbage', () => {
    expect(parseMemoryOps('not json at all', ids)).toEqual([])
    expect(parseMemoryOps('{"error":"bad"}', ids)).toEqual([])
  })
})
