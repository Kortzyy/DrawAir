import { LoaderCircle, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { writingConfig } from '../../config/drawair.config.ts'
import { DWELL_ATTRIBUTE } from '../../interaction/dwellAttribute.ts'
import type { ReaderState } from '../../writing/useLetterReader.ts'
import { useWriting } from '../../writing/writingStore.ts'

/** The typed text's element, which Copy selects when the browser refuses to copy. */
export const TYPED_TEXT_ID = 'typed-text'

interface Props {
  reader: ReaderState
  onRetry: () => void
}

/** The text bar along the bottom: each letter written in the air appears here. */
export function WritingPanel({ reader, onRetry }: Props) {
  const text = useWriting((s) => s.text)
  const last = useWriting((s) => s.last)
  const typedCount = useWriting((s) => s.typedCount)
  const textRef = useRef<HTMLDivElement>(null)

  // Keep the newest words in view.
  useEffect(() => {
    const box = textRef.current
    if (box) box.scrollTop = box.scrollHeight
  }, [text])

  // The newest letter pops in; it is the one the guesses are for.
  const newest = last !== null && text.length > 0

  return (
    <section className="writing glass" aria-labelledby="writing-title">
      <h2 id="writing-title" className="sr-only">
        Typed text
      </h2>
      <WritingNotice />
      <ReaderHint reader={reader} onRetry={onRetry} />
      <div
        id={TYPED_TEXT_ID}
        ref={textRef}
        className="writing__text"
        role="textbox"
        aria-readonly="true"
        aria-multiline="true"
        aria-label="Typed text"
        tabIndex={0}
      >
        {text.length === 0 ? (
          <>
            <span className="writing__caret" aria-hidden="true" />
            <span className="writing__placeholder">Your words appear here</span>
          </>
        ) : (
          <>
            {newest ? text.slice(0, -1) : text}
            {newest && (
              <span key={`${typedCount}-${last.chosen}`} className="writing__new">
                {text.slice(-1)}
              </span>
            )}
            <span className="writing__caret" aria-hidden="true" />
          </>
        )}
      </div>

      {/* Announces each letter as it is typed, without reading out the whole text. */}
      <p className="sr-only" aria-live="polite">
        {newest ? announcement(text.slice(-1), last.chosen, typedCount) : ''}
      </p>
    </section>
  )
}

function ReaderHint({ reader, onRetry }: Props) {
  if (reader.phase === 'loading') {
    return (
      <p className="writing__hint">
        <LoaderCircle size={16} className="spin" aria-hidden="true" />
        Loading the letter reader…
      </p>
    )
  }
  if (reader.phase === 'error') {
    return (
      <p className="writing__hint writing__hint--error" role="alert">
        The letter reader did not load.
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          {...{ [DWELL_ATTRIBUTE]: '' }}
          onClick={onRetry}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Try again
        </button>
      </p>
    )
  }
  return <p className="writing__hint">Write one letter at a time and pause after each. Space adds a gap.</p>
}

/** Short messages such as "Copied", shown for a moment above the text bar. */
function WritingNotice() {
  const notice = useWriting((s) => s.notice)
  // The id of the last message that has timed out. Messages from before this
  // screen opened are not shown again.
  const [hidden, setHidden] = useState(notice?.id ?? 0)

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setHidden(notice.id), writingConfig.noticeMs)
    return () => window.clearTimeout(timer)
  }, [notice])

  const text = notice && notice.id > hidden ? notice.text : ''
  return (
    <p className={`writing__notice${text ? ' is-shown' : ''}`} role="status">
      {text}
    </p>
  )
}

/** "Typed A", or "Changed to R" after a swap. */
function announcement(char: string, chosen: number, count: number): string {
  // An invisible mark that alternates, so typing the same letter twice is
  // still a change that screen readers announce.
  const mark = count % 2 === 0 ? '' : '​'
  return `${chosen === 0 ? 'Typed' : 'Changed to'} ${char}${mark}`
}
