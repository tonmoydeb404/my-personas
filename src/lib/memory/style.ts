/**
 * The measured style card (architecture section 12, spec 15): computed from the user's own
 * messages with no model call, rendered as one prompt line the persona can mirror.
 */

export type MeasuredStyle = {
  /** Average message length in characters. */
  avgChars: number
  /** Emojis per message. */
  emojiRate: number
  /** Share of messages written (almost) entirely in lowercase. */
  lowercaseRatio: number
  /** Share of messages containing '!'. */
  exclaimRate: number
  /** Share of messages containing '?'. */
  questionRate: number
  /** Local hour (0-23) of the user's most active messaging time. */
  topHour: number
  /** How many messages the measurement is based on. */
  sample: number
}

export type RelationshipState = 'just met' | 'comfortable' | 'close'

const EMOJI = /[\p{Extended_Pictographic}\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu
const HOUR_LABELS: Array<[string, number, number]> = [
  ['late nights', 23, 24],
  ['late nights', 0, 5],
  ['mornings', 5, 11],
  ['afternoons', 11, 17],
  ['evenings', 17, 23],
]

/** Measures the user's texting style from their messages (pure, spec 15). */
export function measureStyle(messages: ReadonlyArray<{ text: string; createdAt: string }>): MeasuredStyle {
  const count = messages.length
  if (count === 0) {
    return {
      avgChars: 0,
      emojiRate: 0,
      lowercaseRatio: 0,
      exclaimRate: 0,
      questionRate: 0,
      topHour: 12,
      sample: 0,
    }
  }
  let chars = 0
  let emojis = 0
  let lowercase = 0
  let exclamations = 0
  let questions = 0
  const hours = new Array<number>(24).fill(0)
  for (const m of messages) {
    const text = m.text.trim()
    chars += text.length
    emojis += (text.match(EMOJI) ?? []).length
    const letters = text.replace(/[^a-zA-Z]/g, '')
    const lowered = letters.toLowerCase()
    if (letters.length > 0 && lowered === letters) lowercase += 1
    if (text.includes('!')) exclamations += 1
    if (text.includes('?')) questions += 1
    hours[new Date(m.createdAt).getHours()] += 1
  }
  const topHour = hours.indexOf(Math.max(...hours))
  return {
    avgChars: Math.round(chars / count),
    emojiRate: emojis / count,
    lowercaseRatio: lowercase / count,
    exclaimRate: exclamations / count,
    questionRate: questions / count,
    topHour,
    sample: count,
  }
}

/** The relationship state (architecture section 12): volume and span, shifting over weeks. */
export function relationshipState(userCount: number, spanDays: number): RelationshipState {
  if (userCount < 20 || spanDays < 3) return 'just met'
  if (userCount >= 100 && spanDays >= 21) return 'close'
  return 'comfortable'
}

/** One prompt line describing how the user texts. Wording is deliberately plain. */
export function renderStyleLine(style: MeasuredStyle): string {
  if (style.sample === 0) return ''
  const length =
    style.avgChars < 40
      ? 'very short'
      : style.avgChars < 100
        ? 'short'
        : style.avgChars < 200
          ? 'medium-length'
          : 'long'
  const parts = [`writes ${length} messages`]
  if (style.lowercaseRatio > 0.5) parts.push('usually lowercase')
  if (style.emojiRate < 0.05) parts.push('rarely emoji')
  else if (style.emojiRate >= 0.3) parts.push('often emoji')
  if (style.exclaimRate > 0.25) parts.push('exclaims a lot')
  if (style.questionRate > 0.3) parts.push('asks a lot of questions')
  const label = HOUR_LABELS.find(([, from, to]) => style.topHour >= from && style.topHour < to)?.[0] ?? 'evenings'
  parts.push(`usually texts ${label}`)
  return `Style notes: the user ${parts.join(', ')}. Mirror this naturally unless they ask for something different this time — do not mention it.`
}

/**
 * One prompt line about how long the user and this persona have known each other. The card
 * wins when it defines the relationship itself (a "best friend since school" persona must not be
 * told to act reserved on day one; spec 33), hence the leading clause.
 */
export function renderRelationshipLine(state: RelationshipState): string {
  const lead = 'Unless your persona card says otherwise,'
  if (state === 'just met') return `${lead} you barely know each other yet — a little reserved is natural.`
  if (state === 'close') return `${lead} you know each other very well, like an old friend.`
  return `${lead} you know each other fairly well.`
}
