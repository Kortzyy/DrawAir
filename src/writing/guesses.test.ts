import { describe, expect, it } from 'vitest'
import { pickGuesses } from './guesses.ts'

const scores = [
  { label: 'O', score: 0.5 },
  { label: '0', score: 0.3 },
  { label: 'D', score: 0.1 },
  { label: 'Q', score: 0.06 },
  { label: '6', score: 0.04 },
]

describe('pickGuesses', () => {
  it('keeps only letters for letters, best first, rescaled within the set', () => {
    const guesses = pickGuesses(scores, 'upper', 3)
    expect(guesses.map((g) => g.label)).toEqual(['O', 'D', 'Q'])
    expect(guesses[0].score).toBeCloseTo(0.5 / 0.66)
  })

  it('keeps only digits for digits', () => {
    const guesses = pickGuesses(scores, 'digits', 3)
    expect(guesses.map((g) => g.label)).toEqual(['0', '6'])
    expect(guesses[0].score).toBeCloseTo(0.3 / 0.34)
  })

  it('sorts unsorted scores and stops at the count', () => {
    const guesses = pickGuesses([...scores].reverse(), 'lower', 2)
    expect(guesses.map((g) => g.label)).toEqual(['O', 'D'])
  })

  it('copes with no scores', () => {
    expect(pickGuesses([], 'upper', 3)).toEqual([])
    expect(pickGuesses([{ label: 'A', score: 0 }], 'upper', 3)).toEqual([{ label: 'A', score: 0 }])
  })
})
