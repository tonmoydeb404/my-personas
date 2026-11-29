import { describe, expect, it } from 'vitest'
import { buildDraftPrompt, parsePersonaDraft, webSearchProviderOptions } from './generate-card'

const DRAFT = {
  name: 'Coach Kai',
  tagline: 'A gruff personal trainer',
  systemPrompt:
    'You are Coach Kai. You text like a drill sergeant with a soft side.',
}

describe('buildDraftPrompt', () => {
  it('drafts from the idea alone when there is no current draft', () => {
    const { system, prompt } = buildDraftPrompt({
      idea: 'A gruff personal trainer',
      current: null,
      webSearch: false,
    })
    expect(system).not.toContain('existing draft')
    expect(prompt).toContain('A gruff personal trainer')
    expect(prompt).not.toContain('current draft')
  })

  it('frames the idea as a change request when a current draft exists', () => {
    const { system, prompt } = buildDraftPrompt({
      idea: 'Make him older and more sarcastic',
      current: DRAFT,
      webSearch: false,
    })
    expect(system).toContain('existing draft')
    expect(prompt).toContain(JSON.stringify(DRAFT))
    expect(prompt).toContain('Make him older and more sarcastic')
  })

  it('adds the web-search rule only when enabled', () => {
    const off = buildDraftPrompt({ idea: 'x', current: null, webSearch: false })
    const on = buildDraftPrompt({ idea: 'x', current: DRAFT, webSearch: true })
    expect(off.system).not.toContain('Web results')
    expect(on.system).toContain('Web results')
  })
})

describe('parsePersonaDraft', () => {
  it('reads a clean JSON object', () => {
    expect(parsePersonaDraft(JSON.stringify(DRAFT))).toEqual(DRAFT)
  })

  it('reads JSON wrapped in markdown fences', () => {
    const raw = '```json\n' + JSON.stringify(DRAFT, null, 2) + '\n```'
    expect(parsePersonaDraft(raw)).toEqual(DRAFT)
  })

  it('reads JSON surrounded by prose', () => {
    const raw = `Here is your persona:\n${JSON.stringify(DRAFT)}\nHope this helps!`
    expect(parsePersonaDraft(raw)).toEqual(DRAFT)
  })

  it('trims the string fields', () => {
    const raw = JSON.stringify({ ...DRAFT, name: `  ${DRAFT.name} ` })
    expect(parsePersonaDraft(raw)?.name).toBe(DRAFT.name)
  })

  it('accepts a missing or empty tagline', () => {
    expect(
      parsePersonaDraft(
        JSON.stringify({ name: 'Kai', systemPrompt: 'You are Kai.' }),
      ),
    ).toEqual({
      name: 'Kai',
      tagline: '',
      systemPrompt: 'You are Kai.',
    })
  })

  it('returns null when name or card are missing', () => {
    expect(parsePersonaDraft(JSON.stringify({ name: 'Kai' }))).toBeNull()
    expect(
      parsePersonaDraft(JSON.stringify({ systemPrompt: 'You are Kai.' })),
    ).toBeNull()
    expect(
      parsePersonaDraft(
        JSON.stringify({ name: 3, systemPrompt: 'You are Kai.' }),
      ),
    ).toBeNull()
  })

  it('returns null without any JSON at all', () => {
    expect(parsePersonaDraft('I cannot draft that, sorry!')).toBeNull()
    expect(parsePersonaDraft('{"name": "Kai"')).toBeNull()
    expect(parsePersonaDraft('')).toBeNull()
  })
})

describe('webSearchProviderOptions', () => {
  it('uses xAI Live Search for xai', () => {
    expect(webSearchProviderOptions('xai')).toEqual({
      xai: { search_parameters: { mode: 'auto' } },
    })
  })

  it('uses the OpenRouter web plugin for openrouter', () => {
    expect(webSearchProviderOptions('openrouter')).toEqual({
      openrouter: { plugins: [{ id: 'web', max_results: 3 }] },
    })
  })

  it('adds nothing for providers without a web-search flag', () => {
    expect(webSearchProviderOptions('groq')).toEqual({})
    expect(webSearchProviderOptions('azure')).toEqual({})
    expect(webSearchProviderOptions('openai-compatible')).toEqual({})
  })
})
