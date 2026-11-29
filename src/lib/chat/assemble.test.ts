import { describe, expect, it } from 'vitest'
import { CONTEXT_RULES, TEXTING_RULES } from './context'
import { assembleContext, inputBudget } from './assemble'
import { estimateTokens } from './tokens'
import { mergeSummaryPrompt } from './summarize'

describe('estimateTokens', () => {
  it('is roughly a quarter of the text, never zero', () => {
    expect(estimateTokens('')).toBe(1)
    expect(estimateTokens('abcd')).toBe(1)
    expect(estimateTokens('abcde')).toBe(2)
    expect(estimateTokens('x'.repeat(400))).toBe(100)
  })
})

describe('inputBudget', () => {
  it('caps input and reserves room for the reply', () => {
    expect(inputBudget(256_000)).toBe(6000) // the cap dominates big windows
    expect(inputBudget(8192)).toBe(6000)
    expect(inputBudget(4096)).toBe(2048)
    expect(inputBudget(2048)).toBe(1024) // floor: always send something
  })
})

describe('assembleContext', () => {
  const turn = (i: number) => ({ role: i % 2 === 0 ? ('user' as const) : ('assistant' as const), text: `m${i}` })
  const history = (n: number) => Array.from({ length: n }, (_, i) => turn(i))

  it('layers the system prompt stable-first: card, rules, memories, summary, clock', () => {
    const { system } = assembleContext({
      personaCard: '  You are Kai.  ',
      history: history(4),
      userMemories: ['- (fact) Lives in Berlin'],
      personaMemories: ['- (relationship) Trains with Kai weekly'],
      chatMemories: ['- (event) Asked about morning runs'],
      summary: 'Met at the conference.',
      contextWindow: 8192,
      now: new Date('2026-11-28T20:15:00'),
    })
    expect(system.startsWith('You are Kai.')).toBe(true)
    expect(system).toContain(TEXTING_RULES)
    expect(system).toContain('What you remember about the user:\n- (fact) Lives in Berlin')
    expect(system).toContain('What you remember about this person and your history together:')
    expect(system).toContain('What you remember about this conversation:')
    expect(system).toContain('Earlier in this chat (summary):\nMet at the conference.')
    expect(system).toMatch(/Current time: .*2026.*8:15\sPM\./)
    expect(system.indexOf('You are Kai.')).toBeLessThan(system.indexOf(TEXTING_RULES))
    expect(system.indexOf(TEXTING_RULES)).toBeLessThan(system.indexOf('What you remember about the user'))
    expect(system.indexOf('What you remember about the user')).toBeLessThan(
      system.indexOf('What you remember about this person'),
    )
    expect(system.indexOf('this conversation')).toBeLessThan(system.indexOf('Earlier in this chat'))
    expect(system.indexOf('Earlier in this chat')).toBeLessThan(system.indexOf('Current time'))
  })

  it('omits the memory layers when none are passed', () => {
    const { system } = assembleContext({ personaCard: 'Kai.', history: [], contextWindow: 8192 })
    expect(system).not.toContain('What you remember')
    // No remembered context to frame, so the framing note must be gone too (spec 31).
    expect(system).not.toContain(CONTEXT_RULES)
  })

  it('frames remembered context as known background, right after the rules (spec 31)', () => {
    const { system } = assembleContext({
      personaCard: 'Kai.',
      history: history(2),
      userMemories: ['- (fact) Lives in Berlin'],
      summary: 'Met at the conference.',
      contextWindow: 8192,
    })
    expect(system).toContain(CONTEXT_RULES)
    expect(system.indexOf(TEXTING_RULES)).toBeLessThan(system.indexOf(CONTEXT_RULES))
    expect(system.indexOf(CONTEXT_RULES)).toBeLessThan(system.indexOf('What you remember about the user'))
  })

  it('renders voice samples between the card and the rules (spec 32)', () => {
    const { system } = assembleContext({
      personaCard: 'You are Kai.',
      voiceSamples: [{ user: 'feeling kinda off today', reply: 'rough day?' }],
      history: history(2),
      contextWindow: 8192,
    })
    expect(system).toContain(
      'Examples of how you text (match this voice, do not copy them literally):\nUser: feeling kinda off today\nYou: rough day?',
    )
    expect(system.indexOf('You are Kai.')).toBeLessThan(system.indexOf('Examples of how you text'))
    expect(system.indexOf('Examples of how you text')).toBeLessThan(system.indexOf(TEXTING_RULES))
  })

  it('omits the samples layer when the persona has none, and skips blank rows (spec 32)', () => {
    const without = assembleContext({ personaCard: 'Kai.', history: [], contextWindow: 8192 })
    expect(without.system).not.toContain('Examples of how you text')

    const blank = assembleContext({
      personaCard: 'Kai.',
      voiceSamples: [{ user: '   ', reply: 'hi' }],
      history: [],
      contextWindow: 8192,
    })
    expect(blank.system).not.toContain('Examples of how you text')
  })

  it('places the style and relationship lines after memories, before the summary (spec 15)', () => {
    const { system } = assembleContext({
      personaCard: 'Kai.',
      history: [],
      personaMemories: ['- (relationship) Trains with Kai weekly'],
      styleLine: 'Style notes: the user writes very short messages.',
      relationshipLine: 'You know each other fairly well.',
      summary: 'Met at the conference.',
      contextWindow: 8192,
    })
    expect(system).toContain('Style notes: the user writes very short messages.')
    expect(system).toContain('You know each other fairly well.')
    expect(system.indexOf('What you remember about this person')).toBeLessThan(system.indexOf('Style notes:'))
    expect(system.indexOf('Style notes:')).toBeLessThan(system.indexOf('Earlier in this chat'))
  })

  it('drops the oldest turns first and reports how many', () => {
    // Fat turns so the budget actually binds: ~80 tokens each against a 2048 budget.
    const fat = (i: number) => ({ role: i % 2 === 0 ? ('user' as const) : ('assistant' as const), text: `m${i} ${'x'.repeat(300)}` })
    const { messages, droppedTurns } = assembleContext({
      personaCard: 'Kai.',
      history: Array.from({ length: 40 }, (_, i) => fat(i)),
      contextWindow: 4096,
    })
    expect(droppedTurns).toBeGreaterThan(0)
    const last = String(messages.at(-1)?.content)
    expect(last.startsWith('m39 ')).toBe(true)
    expect(messages[0]?.content).not.toContain('m0 ')
  })

  it('never drops the newest turn, even when it alone breaks the budget', () => {
    const { messages, droppedTurns } = assembleContext({
      personaCard: 'Kai.',
      history: [{ role: 'user', text: 'x'.repeat(40_000) }],
      contextWindow: 2048,
    })
    expect(messages).toHaveLength(1)
    expect(droppedTurns).toBe(0)
  })

  it('counts the system prompt against the budget', () => {
    const fat = (i: number) => ({ role: i % 2 === 0 ? ('user' as const) : ('assistant' as const), text: `m${i} ${'x'.repeat(300)}` })
    const turns40 = Array.from({ length: 40 }, (_, i) => fat(i))
    const small = assembleContext({ personaCard: 'Kai.', history: turns40, contextWindow: 4096 })
    const huge = assembleContext({ personaCard: `Kai. ${'x'.repeat(20_000)}`, history: turns40, contextWindow: 4096 })
    expect(huge.messages.length).toBeLessThan(small.messages.length)
    expect(huge.droppedTurns).toBeGreaterThan(small.droppedTurns)
  })

  it('drops empty messages wherever they sit', () => {
    const { messages } = assembleContext({
      personaCard: 'Kai.',
      history: [{ role: 'user', text: '   ' }, turn(1), { role: 'assistant', text: '' }, turn(2)],
      contextWindow: 8192,
    })
    expect(messages.map((m) => m.content)).toEqual(['m1', 'm2'])
  })

  it('merges consecutive bubbles into one turn separated by blank lines (spec 33)', () => {
    const { messages } = assembleContext({
      personaCard: 'Kai.',
      history: [
        { role: 'user', text: 'hey' },
        { role: 'assistant', text: 'hey!' },
        { role: 'assistant', text: 'how was the run?' },
        { role: 'user', text: 'good' },
      ],
      contextWindow: 8192,
    })
    expect(messages.map((m) => [m.role, m.content])).toEqual([
      ['user', 'hey'],
      ['assistant', 'hey!\n\nhow was the run?'],
      ['user', 'good'],
    ])
  })

  it('inlines the quoted message when the user replied to one (spec 33)', () => {
    const { messages } = assembleContext({
      personaCard: 'Kai.',
      history: [
        { role: 'assistant', text: 'tuesday or thursday?' },
        { role: 'user', text: 'thursday', replyTo: 'tuesday or thursday?' },
      ],
      contextWindow: 8192,
    })
    expect(messages.at(-1)?.content).toBe('[replying to: "tuesday or thursday?"]\nthursday')
  })

  it('adds the gap since the previous reply only when it is long (spec 33)', () => {
    const at = (iso: string) => ({ createdAt: iso })
    const long = assembleContext({
      personaCard: 'Kai.',
      history: [
        { role: 'assistant', text: 'good luck today', ...at('2026-11-29T09:00:00Z') },
        { role: 'user', text: 'it went ok', ...at('2026-11-29T12:00:00Z') },
      ],
      contextWindow: 8192,
    })
    expect(long.system).toContain('Their latest message came about 3 hours after your previous one.')
    expect(long.system).toContain('Gaps are normal')

    const short = assembleContext({
      personaCard: 'Kai.',
      history: [
        { role: 'assistant', text: 'good luck today', ...at('2026-11-29T09:00:00Z') },
        { role: 'user', text: 'thanks', ...at('2026-11-29T09:04:00Z') },
      ],
      contextWindow: 8192,
    })
    expect(short.system).not.toContain('after your previous one')
    expect(short.system).not.toContain('Gaps are normal')

    const untimed = assembleContext({ personaCard: 'Kai.', history: history(4), contextWindow: 8192 })
    expect(untimed.system).not.toContain('after your previous one')
  })

  it('tells the persona how late a proactive answer is (spec 33)', () => {
    const { system } = assembleContext({
      personaCard: 'Kai.',
      history: history(2),
      contextWindow: 8192,
      lateByMs: 2 * 86_400_000,
    })
    expect(system).toContain('You are answering it 2 days late.')
  })

  it('leaves out chat memories whose source messages are all in the window (spec 33)', () => {
    const thread = [
      { id: 'a', role: 'user' as const, text: 'my landlord is raising the rent 30%' },
      { id: 'b', role: 'assistant' as const, text: 'that is steep. do you have to decide soon?' },
      { id: 'c', role: 'user' as const, text: 'two months' },
    ]
    const { system, omittedChatMemories } = assembleContext({
      personaCard: 'Kai.',
      history: thread,
      chatMemories: [
        { line: '- (event) Rent is going up 30%', sources: ['a'] },
        { line: '- (fact) Has two months to decide', sources: ['c', 'a'] },
        { line: '- (goal) Wants to stay in the neighbourhood', sources: ['zz-aged-out'] },
        '- (fact) Plain line without sources stays',
      ],
      contextWindow: 8192,
    })
    expect(system).not.toContain('Rent is going up')
    expect(system).not.toContain('two months to decide')
    expect(system).toContain('Wants to stay in the neighbourhood')
    expect(system).toContain('Plain line without sources stays')
    expect(omittedChatMemories).toBe(2)
  })

  it('drops the framing note too when deduplication empties the memory layers (spec 33)', () => {
    const { system } = assembleContext({
      personaCard: 'Kai.',
      history: [{ id: 'a', role: 'user', text: 'moved to berlin' }],
      chatMemories: [{ line: '- (event) Moved to Berlin', sources: ['a'] }],
      contextWindow: 8192,
    })
    expect(system).not.toContain('What you remember')
    expect(system).not.toContain(CONTEXT_RULES)
  })
})

describe('mergeSummaryPrompt', () => {
  it('merges the previous summary with the transcript and demands summary-only output', () => {
    const prompt = mergeSummaryPrompt('Lives in Berlin.', [
      { role: 'user', text: 'I got a dog.' },
      { role: 'assistant', text: 'Congrats!' },
    ])
    expect(prompt).toContain('Previous summary:\nLives in Berlin.')
    expect(prompt).toContain('User: I got a dog.')
    expect(prompt).toContain('Persona: Congrats!')
    expect(prompt).toContain('Output the merged summary only.')
  })

  it('says when there is no previous summary', () => {
    expect(mergeSummaryPrompt(null, [{ role: 'user', text: 'hi' }])).toContain('(none yet)')
  })
})
