const DAY_MS = 24 * 60 * 60 * 1000

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long' })
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

/** Clock time for a message bubble, in the user's locale (for example "8:04 PM"). */
export function formatMessageTime(iso: string): string {
  return timeFormat.format(new Date(iso))
}

/**
 * Timestamp for a chat list row: the time if it was today, the weekday if it
 * was within the last week, otherwise a short date.
 */
export function formatListTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (date.getTime() >= startOfToday) return timeFormat.format(date)
  if (date.getTime() >= startOfToday - 6 * DAY_MS) return weekdayFormat.format(date)
  return dateFormat.format(date)
}

const dayFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

/** Divider label for a day in a thread: "Today", "Yesterday", the weekday this week, else a date. */
export function formatDayLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const daysAgo = Math.round((startOfToday - startOfDate) / DAY_MS)
  if (daysAgo <= 0) return 'Today'
  if (daysAgo === 1) return 'Yesterday'
  if (daysAgo < 7) return weekdayFormat.format(date)
  return dayFormat.format(date)
}
