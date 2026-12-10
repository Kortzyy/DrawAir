import { describe, expect, it } from 'vitest'
import { subjectHand } from './handedness.ts'

describe('subjectHand', () => {
  it('uses the label as is for raw (unmirrored) frames', () => {
    expect(subjectHand([{ categoryName: 'Right', score: 0.97 }], false)).toEqual({ side: 'Right', score: 0.97 })
  })

  it('swaps the label when the frames sent to MediaPipe were mirrored', () => {
    expect(subjectHand([{ categoryName: 'Right', score: 0.9 }], true).side).toBe('Left')
    expect(subjectHand([{ categoryName: 'Left', score: 0.9 }], true).side).toBe('Right')
  })

  it('returns no side for missing or unknown labels', () => {
    expect(subjectHand(undefined).side).toBeNull()
    expect(subjectHand([]).side).toBeNull()
    expect(subjectHand([{ categoryName: 'Both' }]).side).toBeNull()
  })
})
