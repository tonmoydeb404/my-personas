import { DoubleCheckIcon } from '#/components'
import type { MessageRole } from '#/data'

/** What a bubble needs to render. `time` is already formatted for display. */
export type BubbleMessage = { role: MessageRole; text: string; time: string }

/**
 * A single message bubble. `first` marks the first bubble of a run from the
 * same sender, which gets the pointed corner and extra top spacing.
 * Messages starting with a slash command (e.g. "/plan") highlight the command.
 */
export function Bubble({ msg, first }: { msg: BubbleMessage; first: boolean }) {
  const out = msg.role === 'user'
  const slash = out ? /^(\/\w+)(\s.*)?$/s.exec(msg.text) : null

  return (
    <div
      className={`animate-bubble-in flex ${first ? 'mt-3' : 'mt-[3px]'} ${out ? 'justify-end' : 'justify-start'}`}
    >
      <div
        className={`max-w-[85%] rounded-md px-3 py-2 shadow-soft md:max-w-[62%] ${
          out ? 'bg-bubble-out' : 'bg-surface'
        } ${first ? (out ? 'rounded-tr-[3px]' : 'rounded-tl-[3px]') : ''}`}
      >
        <span className="text-[16.5px] leading-[1.38] tracking-[-0.004em] break-words whitespace-pre-wrap">
          {slash ? (
            <>
              <span className="font-medium text-accent-ink">{slash[1]}</span>
              {slash[2]}
            </>
          ) : (
            msg.text
          )}
        </span>
        <span className="ml-2 inline-flex items-center gap-[5px] align-[-1px] text-[12.5px] whitespace-nowrap text-ink-3">
          {msg.time}
          {out && (
            <span className="text-read">
              <DoubleCheckIcon />
            </span>
          )}
        </span>
      </div>
    </div>
  )
}
