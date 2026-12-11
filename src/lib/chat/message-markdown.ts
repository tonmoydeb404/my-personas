/**
 * Prepares bubble text for markdown rendering (spec 42). Pure text in, text out.
 */

/**
 * Drops blank lines (outside fenced code blocks) from a bubble's text.
 *
 * Markdown parsers open a new paragraph at a blank line, and the chat renderer maps
 * paragraphs to inline nodes — without flattening, a multi-paragraph bubble (users write
 * these; the reply splitter only splits *outgoing* beats) would visually merge its
 * paragraphs. Flattening keeps one flow, with `remark-breaks` turning the remaining
 * single newlines into line breaks. Fenced code (``` or ~~~) is left untouched, so blank
 * lines inside a code block survive verbatim.
 */
export function flattenChatMarkdown(text: string): string {
  const lines = text.split('\n')
  const kept: string[] = []
  let inFence = false
  for (const line of lines) {
    // Blank lines only break paragraphs; inside a fence they are content.
    if (!inFence && line.trim() === '') continue
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence
    kept.push(line)
  }
  return kept.join('\n')
}
