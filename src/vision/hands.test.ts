import { describe, expect, it } from 'vitest'
import { toTrackedHands } from './hands.ts'

const hand = (x: number) => Array.from({ length: 21 }, (_, i) => ({ x, y: i / 20, z: 0, visibility: 0 }))
const label = (categoryName: string, score: number) => [{ categoryName, score, index: 0, displayName: '' }]

describe('toTrackedHands', () => {
  it('pairs each hand with its handedness', () => {
    const hands = toTrackedHands({
      landmarks: [hand(0.3), hand(0.7)],
      handedness: [label('Right', 0.97), label('Left', 0.91)],
    })
    expect(hands).toHaveLength(2)
    expect(hands[0]).toMatchObject({ side: 'Right', sideScore: 0.97 })
    expect(hands[0].landmarks[0].x).toBe(0.3)
    expect(hands[1]).toMatchObject({ side: 'Left', sideScore: 0.91 })
  })

  it('returns no hands for an empty result', () => {
    expect(toTrackedHands({ landmarks: [], handedness: [] })).toEqual([])
  })

  it('keeps a hand whose handedness is missing', () => {
    const hands = toTrackedHands({ landmarks: [hand(0.5)], handedness: [] })
    expect(hands).toEqual([expect.objectContaining({ side: null, sideScore: 0 })])
  })

  it('skips incomplete hands', () => {
    expect(toTrackedHands({ landmarks: [hand(0.5).slice(0, 5)], handedness: [label('Left', 0.9)] })).toEqual([])
  })
})
