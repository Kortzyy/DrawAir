import { DWELL_ATTRIBUTE } from '../../interaction/dwellAttribute.ts'
import { typed } from '../../writing/charset.ts'
import { useWriting } from '../../writing/writingStore.ts'

/**
 * The model's best guesses for the last letter, under the writing box. The
 * first was typed; pressing another, by pointing or clicking, swaps it in.
 */
export function GuessChips() {
  const last = useWriting((s) => s.last)
  const swap = useWriting((s) => s.swap)
  if (!last) return null
  return (
    <div className="guesses" role="group" aria-labelledby="guesses-label">
      <span id="guesses-label" className="guesses__label">
        {last.charset === 'digits' ? 'Last digit' : 'Last letter'}
      </span>
      {last.guesses.map((g, i) => {
        const char = typed(g.label, last.charset)
        const percent = Math.round(g.score * 100)
        return (
          <button
            key={g.label}
            type="button"
            className="guess"
            {...{ [DWELL_ATTRIBUTE]: '' }}
            aria-pressed={i === last.chosen}
            title={i === last.chosen ? 'Typed' : `Change the last letter to ${char}`}
            onClick={() => swap(i)}
          >
            <span className="guess__char">{char}</span>
            <span className="sr-only">, </span>
            <span className="guess__score">{percent}%</span>
          </button>
        )
      })}
    </div>
  )
}
