// Turns the model's scores for all 36 characters into the few guesses shown
// for one letter.

import { type Charset, inCharset } from './charset.ts'

export interface Guess {
  /** A model label: a digit or a capital letter. */
  label: string
  /** Confidence within the chosen character set, from 0 to 1. */
  score: number
}

/**
 * Keeps the characters of the chosen set, best first, with their scores
 * rescaled to add up to 1 within the set.
 */
export function pickGuesses(scores: readonly Guess[], charset: Charset, count: number): Guess[] {
  const allowed = scores.filter((s) => inCharset(s.label, charset))
  const total = allowed.reduce((sum, s) => sum + s.score, 0)
  return [...allowed]
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map((s) => ({ label: s.label, score: total > 0 ? s.score / total : 0 }))
}
