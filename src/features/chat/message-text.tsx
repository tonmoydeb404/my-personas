import { memo } from 'react'
import type { ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'
import { flattenChatMarkdown } from '#/lib/chat'

/**
 * A bold line: personas drift toward headings, and a bubble is not a document (spec 42).
 */
const boldLine = ({ children }: { children?: ReactNode }) => (
  <span className="block font-semibold">{children}</span>
)

/**
 * Chat-safe markdown map (spec 42). A bubble is a text message: block constructs render
 * compactly, paragraphs render inline so the message timestamp keeps riding the last
 * line, and raw markup never becomes HTML (react-markdown escapes it to plain text and
 * neutralises `javascript:` hrefs — architecture section 14's sanitising renderer).
 */
const chatComponents: Components = {
  // Inline flow: one paragraph per bubble is the norm (blank lines are flattened first).
  p: ({ children }) => <span>{children}</span>,
  h1: boldLine,
  h2: boldLine,
  h3: boldLine,
  h4: boldLine,
  h5: boldLine,
  h6: boldLine,
  ul: ({ children }) => <ul className="my-0.5 list-disc ps-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-0.5 list-decimal ps-5">{children}</ol>,
  blockquote: ({ children }) => <blockquote className="my-0.5 border-s-2 ps-2.5">{children}</blockquote>,
  // The inner chip styling is cleared inside a block, the `pre` carries it instead.
  pre: ({ children }) => (
    <pre className="my-0.5 overflow-x-auto rounded-md bg-muted px-2.5 py-1.5 font-mono text-[0.8125em] [&_code]:bg-transparent [&_code]:px-0 [&_code]:py-0">
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code className="rounded-[4px] bg-muted px-1 py-0.5 font-mono text-[0.8125em]">{children}</code>
  ),
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-ink underline underline-offset-2">
      {children}
    </a>
  ),
  hr: () => <span className="my-1 block h-px bg-border" aria-hidden="true" />,
}

/**
 * Message text with chat-appropriate markdown (spec 42): bold, italic, strikethrough,
 * inline code, links and line breaks render like a chat app; headings, lists, quotes and
 * code blocks degrade to compact bubble-safe shapes; images and tables are dropped to
 * their text (images would also let model output load remote content). Text stays plain
 * in storage and in model history (specs 08, 38) — this is the rendering layer only.
 * Renders inline (a fragment), so siblings — the message timestamp — keep flowing beside
 * it. Memoised: the thread re-renders on every draft keystroke and a parse per message
 * adds up.
 */
export const MessageText = memo(function MessageText({ text }: { text: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkBreaks]}
      components={chatComponents}
      disallowedElements={['img', 'table']}
    >
      {flattenChatMarkdown(text)}
    </ReactMarkdown>
  )
})
