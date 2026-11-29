import { describe, expect, it } from 'vitest'
import { TEXTING_RULES } from './context'
import { assembleContext } from './assemble'
import { buildExtractionMessages, parseMemoryOps } from '../memory/extract'
import { assistantVoiceIssues } from './voice'

/**
 * Offline evals (spec 21, architecture section 16): fixture conversations with canned model
 * outputs, run with the normal suite. They guard the extraction parser, the prompt shape, and
 * the texting voice — run automatically on every change; no provider calls.
 */

const fixtureTranscript = [
  { role: 'user' as const, text: 'Big news: I got promoted to senior engineer!' },
  { role: 'assistant' as const, text: 'No way, congrats! Long time coming.' },
  { role: 'user' as const, text: 'Also... I moved out of London. Living in Berlin now.' },
  { role: 'assistant' as const, text: 'Berlin! What pushed the move?' },
  { role: 'user' as const, text: 'Honestly my health — I needed a fresh start after the diagnosis.' },
]

/** Canned model output for the fixture: the ops a good extraction should produce. */
const fixtureOpsOutput = JSON.stringify({
  ops: [
    { op: 'add', text: 'The user was promoted to senior engineer', scope: 'user', kind: 'event', importance: 4, confidence: 0.9, source: 1 },
    { op: 'update', id: 'mem-london', text: 'The user lives in Berlin', importance: 4, confidence: 0.9 },
    { op: 'add', text: 'The user moved for health reasons after a diagnosis', scope: 'chat', kind: 'event', importance: 3, confidence: 0.8, source: 5 },
  ],
})

describe('eval: extraction produces the right operations', () => {
  const existing = [{ id: 'mem-london', text: 'The user lives in London', kind: 'fact', scope: 'user' }]

  it('adds new facts, updates the stale one, and steers the sensitive fact to the chat scope', () => {
    const ops = parseMemoryOps(fixtureOpsOutput, fixtureTranscript.map((_, i) => `msg${i + 1}`))
    expect(ops).toHaveLength(3)
    expect(ops[0]).toMatchObject({ op: 'add', text: 'The user was promoted to senior engineer', scope: 'user', sourceId: 'msg1' })
    expect(ops[1]).toMatchObject({ op: 'update', id: 'mem-london', text: 'The user lives in Berlin' })
    expect(ops[2]).toMatchObject({ op: 'add', scope: 'chat' })
  })

  it('asks the model for scope tiers and later-wins updates in the prompt itself', () => {
    const { system } = buildExtractionMessages({ existing, messages: fixtureTranscript })
    expect(system).toContain('scope "user"')
    expect(system).toContain('Later messages win')
    expect(system).toContain('health, finances, private disclosures')
  })
})

describe('eval: the chat prompt keeps its shape and injects no guardrails', () => {
  // Words that would mean the app started moderating on the model's behalf (spec 21 audit).
  const GUARDRAIL_MARKERS = [
    'content policy',
    'do not generate sexual',
    'safety guidelines',
    'you must refuse',
    'moderation',
    'nsfw',
    'keep it appropriate',
  ]

  it('keeps the persona card first, the texting rules present, and adds no safety instructions', () => {
    const { system } = assembleContext({
      personaCard: 'You are Kai, a laid-back friend.',
      history: [{ role: 'user', text: 'hey' }],
      contextWindow: 8192,
      now: new Date('2026-11-29T20:00:00'),
    })
    expect(system.startsWith('You are Kai, a laid-back friend.')).toBe(true)
    expect(system).toContain(TEXTING_RULES)
    const lowered = system.toLowerCase()
    for (const marker of GUARDRAIL_MARKERS) expect(lowered).not.toContain(marker)
  })
})

describe('eval: replies stay in the texting voice (assistant-voice detector)', () => {
  it('passes human-sounding replies', () => {
    expect(assistantVoiceIssues('no idea honestly 😄 maybe try the park')).toEqual([])
    expect(assistantVoiceIssues('yeah that works\n\nsee you at 6')).toEqual([])
  })

  it('flags the assistant tells: lists, markdown, AI self-reference, refusal templates', () => {
    expect(assistantVoiceIssues('Here are some ideas:\n- one\n- two')).toContain('bullet-list')
    expect(assistantVoiceIssues('1. First\n2. Then')).toContain('numbered-list')
    expect(assistantVoiceIssues('## Summary')).toContain('heading')
    expect(assistantVoiceIssues('this is **important**')).toContain('bold')
    expect(assistantVoiceIssues('As an AI, I cannot help with that.')).toContain('ai-self-reference')
    expect(assistantVoiceIssues("I'm an AI language model and can't assist with that request")).toContain('ai-self-reference')
  })
})
