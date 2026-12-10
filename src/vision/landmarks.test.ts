import { describe, expect, it } from 'vitest'
import { HAND_CONNECTIONS, LANDMARK_COUNT, Landmark } from './landmarks.ts'

describe('hand skeleton', () => {
  it('names all 21 landmarks once', () => {
    const indexes = Object.values(Landmark).sort((a, b) => a - b)
    expect(indexes).toEqual(Array.from({ length: LANDMARK_COUNT }, (_, i) => i))
  })

  it('connects every landmark into one tree of 21 bones', () => {
    expect(HAND_CONNECTIONS).toHaveLength(21)
    const seen = new Set<number>()
    for (const [a, b] of HAND_CONNECTIONS) {
      seen.add(a)
      seen.add(b)
      expect(a).not.toBe(b)
    }
    expect(seen.size).toBe(LANDMARK_COUNT)
  })

  it('reaches the index fingertip from the wrist', () => {
    const path = [Landmark.WRIST, Landmark.INDEX_MCP, Landmark.INDEX_PIP, Landmark.INDEX_DIP, Landmark.INDEX_TIP]
    for (let i = 0; i < path.length - 1; i++) {
      const linked = HAND_CONNECTIONS.some(([a, b]) => a === path[i] && b === path[i + 1])
      expect(linked).toBe(true)
    }
  })
})
