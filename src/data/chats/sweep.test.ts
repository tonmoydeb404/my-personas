import { describe, expect, it } from 'vitest'
import type { Chat } from './chat'
import type { Message } from './message'
import { SWEEP_MIN_AGE_MS, selectSweepTargets } from './sweep'

const NOW = new Date('2026-12-11T12:00:00.000Z')

const chat = (overrides: Partial<Chat> = {}): Chat => ({
  id: 'chat-1',
  personaId: 'persona-1',
  title: 'New chat',
  lastMessagePreview: 'hi',
  lastMessageAt: NOW.toISOString(),
  unread: 0,
  memoryCursor: null,
  memoryLockUntil: null,
  ...overrides,
})

const userMessage = (createdAt: string, overrides: Partial<Message> = {}): Message => ({
  id: `m-${createdAt}`,
  chatId: 'chat-1',
  role: 'user',
  text: 'hi',
  createdAt,
  ...overrides,
})

const personas = [{ id: 'persona-1', archived: false }]

describe('selectSweepTargets', () => {
  it('targets a chat whose last message is an unanswered user message past the threshold', () => {
    const sentAt = new Date(NOW.getTime() - 30 * 60_000).toISOString()
    const target = selectSweepTargets(
      [{ chat: chat({ lastMessageAt: sentAt }), lastUserMessage: userMessage(sentAt) }],
      personas,
      NOW,
    )
    expect(target).toHaveLength(1)
    expect(target[0].personaId).toBe('persona-1')
    expect(target[0].lateByMs).toBe(30 * 60_000)
  })

  it('skips fresh unanswered messages (not late yet)', () => {
    const sentAt = new Date(NOW.getTime() - 60_000).toISOString()
    const targets = selectSweepTargets(
      [{ chat: chat({ lastMessageAt: sentAt }), lastUserMessage: userMessage(sentAt) }],
      personas,
      NOW,
    )
    expect(targets).toEqual([])
  })

  it('skips chats the persona already answered (a later bubble moved lastMessageAt)', () => {
    const sentAt = new Date(NOW.getTime() - 60 * 60_000).toISOString()
    const repliedAt = new Date(NOW.getTime() - 30 * 60_000).toISOString()
    const targets = selectSweepTargets(
      [{ chat: chat({ lastMessageAt: repliedAt }), lastUserMessage: userMessage(sentAt) }],
      personas,
      NOW,
    )
    expect(targets).toEqual([])
  })

  it('tolerates small timestamp differences between the chat row and the message row', () => {
    const sentAt = '2026-12-11T11:30:00.000Z'
    const recorded = '2026-12-11T11:30:00.002Z'
    const targets = selectSweepTargets(
      [{ chat: chat({ lastMessageAt: recorded }), lastUserMessage: userMessage(sentAt) }],
      personas,
      NOW,
    )
    expect(targets).toHaveLength(1)
  })

  it('skips chats without a user message and archived personas', () => {
    const sentAt = new Date(NOW.getTime() - SWEEP_MIN_AGE_MS * 2).toISOString()
    const noUserMessage = selectSweepTargets([{ chat: chat({ lastMessageAt: sentAt }), lastUserMessage: null }], personas, NOW)
    expect(noUserMessage).toEqual([])
    const archived = selectSweepTargets(
      [{ chat: chat({ lastMessageAt: sentAt }), lastUserMessage: userMessage(sentAt) }],
      [{ id: 'persona-1', archived: true }],
      NOW,
    )
    expect(archived).toEqual([])
  })

  it('skips messages from a persona the user has deleted', () => {
    const sentAt = new Date(NOW.getTime() - SWEEP_MIN_AGE_MS * 2).toISOString()
    const targets = selectSweepTargets(
      [{ chat: chat({ personaId: 'persona-gone', lastMessageAt: sentAt }), lastUserMessage: userMessage(sentAt) }],
      personas,
      NOW,
    )
    expect(targets).toEqual([])
  })
})
