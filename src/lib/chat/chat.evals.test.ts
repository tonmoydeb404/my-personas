import { describe, expect, it } from 'vitest'
import { CONTEXT_RULES, TEXTING_RULES } from './context'
import { assembleContext } from './assemble'
import { buildExtractionMessages, parseMemoryOps } from '../memory/extract'
import { assistantVoiceIssues, conversationIssues } from './voice'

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

describe('eval: replies answer instead of recapping (spec 31)', () => {
  it('flags openers that restate the user or narrate the situation', () => {
    expect(assistantVoiceIssues("So you're saying the deadline moved. Got it.")).toContain('recap-opener')
    expect(assistantVoiceIssues('It sounds like things have been stressful lately.')).toContain('recap-opener')
    expect(assistantVoiceIssues('Just to clarify, you need the report by Friday.')).toContain('recap-opener')
    expect(assistantVoiceIssues('To summarise where we are: you moved to Berlin.')).toContain('recap-opener')
    expect(assistantVoiceIssues('If I understand correctly, you want out of the contract.')).toContain('recap-opener')
    expect(assistantVoiceIssues('I understand why that upset you.')).toContain('recap-opener')
  })

  it('lets direct answers, empathy and memory callbacks through', () => {
    expect(assistantVoiceIssues('ugh, that deadline is brutal. want help splitting the work?')).toEqual([])
    expect(assistantVoiceIssues('sounds rough 😔')).toEqual([])
    expect(assistantVoiceIssues('how did the interview go?')).toEqual([])
  })

  it('the prompt itself bans recapping and frames remembered context as known', () => {
    expect(TEXTING_RULES).toContain('Never repeat, rephrase or describe back')
    expect(TEXTING_RULES).toContain('Never repeat yourself either')
    expect(TEXTING_RULES).toContain('do not re-explain or re-summarise the situation unless something actually changed')
    expect(CONTEXT_RULES).toContain('Never recite, list or narrate')

    // The framing sits between the rules and the memory blocks, in the stable layer order.
    const { system } = assembleContext({
      personaCard: 'You are Kai.',
      history: [{ role: 'user', text: 'hey' }],
      userMemories: ['- (fact) Lives in Berlin'],
      contextWindow: 8192,
    })
    expect(system).toContain(CONTEXT_RULES)
    expect(system.indexOf(TEXTING_RULES)).toBeLessThan(system.indexOf(CONTEXT_RULES))
    expect(system.indexOf(CONTEXT_RULES)).toBeLessThan(system.indexOf('What you remember about the user'))
  })
})

describe('eval: the persona explains once and moves on (spec 33)', () => {
  // The owner's reported case: the user states a situation, the persona explains, the user
  // just says "okay, that's great" — and the persona narrates the whole situation again.
  const explanation =
    'ok so a 30% rent hike with two months to decide. you have three real options: negotiate it down with comparable listings, accept it and cut elsewhere, or start looking now so you are not cornered.\n\ni would start looking either way, it gives you leverage.'
  const narratesAgain =
    'so with the 30% rent hike and two months to decide, your three options are still to negotiate with comparable listings, accept it and cut elsewhere, or start looking now so you are not cornered. looking gives you leverage either way.'
  const movesOn = 'cool. tell me what the listings look like when you have browsed a bit'

  it('flags a reply that re-says the previous one after a bare acknowledgement', () => {
    expect(conversationIssues([explanation, narratesAgain])).toContain('repeats-previous-reply')
  })

  it('passes a reply that takes the acknowledgement and moves on', () => {
    expect(conversationIssues([explanation, movesOn])).toEqual([])
  })

  it('does not flag short replies that naturally repeat ("ok" twice)', () => {
    expect(conversationIssues(['ok', 'ok', 'yeah ok'])).toEqual([])
  })

  it('flags three closing questions in a row, not two', () => {
    expect(conversationIssues(['how was it?', 'and the boss?', 'did they say why?'])).toContain('question-streak')
    expect(conversationIssues(['how was it?', 'and the boss?', 'ha, typical.'])).toEqual([])
  })

  it('the rules tell the persona what to do with a bare "ok" and about questions', () => {
    expect(TEXTING_RULES).toContain('When they just acknowledge you')
    expect(TEXTING_RULES).toContain("Don't end every message with a question")
    expect(TEXTING_RULES).toContain('reply with little')
  })
})
