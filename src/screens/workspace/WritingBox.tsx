import type { CSSProperties } from 'react'
import { writingConfig } from '../../config/drawair.config.ts'
import { useSettings } from '../../state/settingsStore.ts'
import type { ReaderState } from '../../writing/useLetterReader.ts'
import { useWriting } from '../../writing/writingStore.ts'

/**
 * Shows where and how big to write, and fills a bar while the pen is up so
 * the writer can see when the letter will be read. Lines outside it still
 * count. Decorative: the writing panel says the same in words.
 */
export function WritingBox({ reader }: { reader: ReaderState }) {
  const lines = useWriting((s) => s.letter.strokes.length)
  const waiting = useWriting((s) => s.waiting)
  const typedCount = useWriting((s) => s.typedCount)
  const pauseMs = writingConfig.letterPauseMs[useSettings((s) => s.letterPause)]

  let caption = 'Open your hand to lift the pen'
  if (reader.phase === 'error') caption = 'Letters can’t be read now'
  else if (lines === 0) caption = 'Write one letter here'
  else if (waiting) caption = 'Reading the letter…'
  else if (reader.phase === 'loading') caption = 'Loading the letter reader…'

  const state = waiting ? ' writing-box--waiting' : lines > 0 ? ' writing-box--active' : ''
  return (
    <div
      className={`writing-box${state}`}
      style={{ '--pause': `${pauseMs}ms` } as CSSProperties}
      aria-hidden="true"
    >
      <span className="writing-box__corner writing-box__corner--tl" />
      <span className="writing-box__corner writing-box__corner--tr" />
      <span className="writing-box__corner writing-box__corner--bl" />
      <span className="writing-box__corner writing-box__corner--br" />
      {typedCount > 0 && <span key={typedCount} className="writing-box__flash" />}
      <span className="writing-box__caption">{caption}</span>
      <span className="writing-box__progress" />
    </div>
  )
}
