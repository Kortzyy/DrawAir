import { describe, expect, it } from 'vitest'
import { OneEuroFilter2D, smoothingFactor } from './oneEuro.ts'

const options = { minCutoffHz: 1.2, beta: 6, speedCutoffHz: 1 }
const FRAME_MS = 1000 / 30

// A repeatable stand-in for MediaPipe's frame-to-frame jitter.
function noise(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296 - 0.5
  }
}

const spread = (values: number[]) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  return Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length)
}

describe('smoothingFactor', () => {
  it('keeps more of the new sample as the cutoff rises', () => {
    expect(smoothingFactor(1, 1 / 30)).toBeLessThan(smoothingFactor(10, 1 / 30))
    expect(smoothingFactor(1000, 1 / 30)).toBeGreaterThan(0.99)
  })
})

describe('OneEuroFilter2D', () => {
  it('passes the first sample through unchanged', () => {
    const filter = new OneEuroFilter2D(options)
    expect(filter.filter({ x: 0.4, y: 0.6 }, 0)).toEqual({ x: 0.4, y: 0.6 })
  })

  it('keeps a still point still', () => {
    const filter = new OneEuroFilter2D(options)
    let out = { x: 0, y: 0 }
    for (let i = 0; i < 30; i++) out = filter.filter({ x: 0.5, y: 0.5 }, i * FRAME_MS)
    expect(out.x).toBeCloseTo(0.5, 9)
    expect(out.y).toBeCloseTo(0.5, 9)
  })

  it('removes most of the jitter from a resting fingertip', () => {
    const filter = new OneEuroFilter2D(options)
    const rand = noise(7)
    const raw: number[] = []
    const smooth: number[] = []
    for (let i = 0; i < 120; i++) {
      const x = 0.5 + rand() * 0.006
      raw.push(x)
      smooth.push(filter.filter({ x, y: 0.5 }, i * FRAME_MS).x)
    }
    expect(spread(smooth.slice(30))).toBeLessThan(spread(raw.slice(30)) * 0.5)
  })

  it('follows a fast stroke closely', () => {
    const filter = new OneEuroFilter2D(options)
    const still = new OneEuroFilter2D({ ...options, beta: 0 })
    let lagFast = 0
    let lagStill = 0
    // One frame height per second, a brisk drawing movement.
    for (let i = 0; i < 30; i++) {
      const x = i / 30
      lagFast = x - filter.filter({ x, y: 0 }, i * FRAME_MS).x
      lagStill = x - still.filter({ x, y: 0 }, i * FRAME_MS).x
    }
    expect(lagFast).toBeLessThan(0.02)
    expect(lagFast).toBeLessThan(lagStill / 3)
  })

  it('ignores a sample with a repeated timestamp', () => {
    const filter = new OneEuroFilter2D(options)
    filter.filter({ x: 0.2, y: 0.2 }, 0)
    expect(filter.filter({ x: 0.9, y: 0.9 }, 0)).toEqual({ x: 0.2, y: 0.2 })
  })

  it('starts over after a reset', () => {
    const filter = new OneEuroFilter2D(options)
    filter.filter({ x: 0.2, y: 0.2 }, 0)
    filter.reset()
    expect(filter.filter({ x: 0.9, y: 0.1 }, 50)).toEqual({ x: 0.9, y: 0.1 })
  })
})
