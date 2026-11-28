/**
 * TEMPORARY in-memory data used while the UI is built before the backend.
 * Replaced by Appwrite tables in spec 04 / 06. Do not add new consumers.
 */

export type Tint = 'teal' | 'violet' | 'blush' | 'sand'

export type Message = {
  id: string
  role: 'user' | 'assistant'
  text: string
  time: string
}

export type Session = {
  id: string
  title: string
  updatedAt: string
  messages: Message[]
}

export type Persona = {
  id: string
  name: string
  tagline: string
  tint: Tint
  pinned?: boolean
  unread: number
  sessions: Session[]
}

const m = (
  id: string,
  role: Message['role'],
  text: string,
  time: string,
): Message => ({ id, role, text, time })

export const personas: Array<Persona> = [
  {
    id: 'kai',
    name: 'Coach Kai',
    tagline: 'Personal trainer',
    tint: 'teal',
    pinned: true,
    unread: 1,
    sessions: [
      {
        id: 'week-plan',
        title: '5K training plan',
        updatedAt: '8:04 PM',
        messages: [
          m('1', 'user', '/plan 4-week beginner 5k, three runs a week', '7:58 PM'),
          m('2', 'assistant', 'Love it. Week 1 is all about easing in.', '7:58 PM'),
          m(
            '3',
            'assistant',
            'Mon: 20 min easy jog / walk intervals\nWed: 20 min the same\nSat: 25 min, keep it conversational',
            '7:58 PM',
          ),
          m('4', 'user', 'What if my knees hurt on Wednesday?', '8:02 PM'),
          m(
            '5',
            'assistant',
            'Then we swap the run for a bike or swim. Pain is a signal, not a challenge.',
            '8:04 PM',
          ),
          m('6', 'assistant', 'Which shoes are you running in right now?', '8:04 PM'),
        ],
      },
      {
        id: 'mobility',
        title: 'Morning mobility',
        updatedAt: 'Tuesday',
        messages: [
          m('1', 'user', 'Give me a 10 minute morning routine', '7:10 AM'),
          m(
            '2',
            'assistant',
            'Cat-cow, hip circles, world’s greatest stretch, then a slow squat hold. Two rounds.',
            '7:10 AM',
          ),
        ],
      },
    ],
  },
  {
    id: 'mira',
    name: 'Mira',
    tagline: 'Writing partner',
    tint: 'violet',
    pinned: true,
    unread: 0,
    sessions: [
      {
        id: 'chapter-3',
        title: 'Chapter 3 rewrite',
        updatedAt: '6:42 PM',
        messages: [
          m(
            '1',
            'user',
            'The opening feels flat. Here is the paragraph: "She walked into the station and waited."',
            '6:30 PM',
          ),
          m(
            '2',
            'assistant',
            'It’s clear, but nothing in it belongs only to her. What does she notice first?',
            '6:41 PM',
          ),
          m('3', 'user', 'The smell of wet wool, probably.', '6:42 PM'),
        ],
      },
    ],
  },
  {
    id: 'anselm',
    name: 'Chef Anselm',
    tagline: 'Cooking guide',
    tint: 'sand',
    unread: 0,
    sessions: [
      {
        id: 'dinner',
        title: 'Table for six',
        updatedAt: '5:03 PM',
        messages: [
          m('1', 'user', 'Dinner for six, one vegetarian, 45 minutes', '5:01 PM'),
          m(
            '2',
            'assistant',
            'Mushroom and white bean ragù over polenta. Everyone eats it, nobody feels left out.',
            '5:03 PM',
          ),
        ],
      },
    ],
  },
  {
    id: 'journal',
    name: 'Journal',
    tagline: 'Reflective listener',
    tint: 'blush',
    unread: 0,
    sessions: [
      {
        id: 'evening',
        title: 'Evening check-in',
        updatedAt: 'Tuesday',
        messages: [
          m('1', 'assistant', 'How did today feel, in one word?', '9:00 PM'),
          m('2', 'user', 'Crowded.', '9:02 PM'),
        ],
      },
    ],
  },
]

export const getPersona = (id: string) => personas.find((p) => p.id === id)

export const newSession = (personaId: string): Session | undefined => {
  const persona = getPersona(personaId)
  if (!persona) return undefined
  const session: Session = {
    id: `new-${Date.now()}`,
    title: 'New chat',
    updatedAt: 'Now',
    messages: [],
  }
  persona.sessions.unshift(session)
  return session
}

export const lastMessage = (persona: Persona) =>
  persona.sessions[0]?.messages.at(-1)
