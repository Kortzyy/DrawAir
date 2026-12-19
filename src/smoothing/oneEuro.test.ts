import { describe, expect, it } from 'vitest'
import { smoothingConfig } from '../config/drawair.config.ts'
import { OneEuroFilter2D, type OneEuroOptions, type Vec2, smoothingFactor } from './oneEuro.ts'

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

// Webcams deliver anything from about 15 frames per second (a dim room, a busy
// laptop) to 60. The smoothing works in seconds, not frames, so it should
// feel the same at any of these rates.
const FRAME_RATES = [15, 30, 60] as const
const LEVELS = ['low', 'medium', 'high'] as const

/** Jitter left after smoothing a resting fingertip, as a share of the raw jitter. */
function jitterLeft(options: OneEuroOptions, fps: number): number {
  const filter = new OneEuroFilter2D(options)
  const rand = noise(7)
  const raw: number[] = []
  const smooth: number[] = []
  for (let i = 0; i < fps * 4; i++) {
    const x = 0.5 + rand() * 0.006
    raw.push(x)
    smooth.push(filter.filter({ x, y: 0.5 }, (i * 1000) / fps).x)
  }
  // The first second lets the filter settle.
  return spread(smooth.slice(fps)) / spread(raw.slice(fps))
}

/** How far the smoothed point trails a stroke after one second, in frame widths. */
function lagAfterOneSecond(options: OneEuroOptions, fps: number, speed = 1): number {
  const filter = new OneEuroFilter2D(options)
  let lag = 0
  for (let i = 0; i <= fps; i++) {
    const x = (speed * i) / fps
    lag = x - filter.filter({ x, y: 0 }, (i * 1000) / fps).x
  }
  return lag
}

describe('OneEuroFilter2D at the frame rates a webcam gives', () => {
  it('keeps a still point exactly still', () => {
    for (const fps of FRAME_RATES) {
      const filter = new OneEuroFilter2D(smoothingConfig.medium)
      for (let i = 0; i < fps * 2; i++) {
        expect(filter.filter({ x: 0.3, y: 0.7 }, (i * 1000) / fps)).toEqual({ x: 0.3, y: 0.7 })
      }
    }
  })

  it('removes at least 40% of the jitter with every setting at every frame rate', () => {
    for (const level of LEVELS) {
      for (const fps of FRAME_RATES) expect(jitterLeft(smoothingConfig[level], fps)).toBeLessThan(0.6)
    }
  })

  it('trails a stroke by about the same distance at 15 and at 60 frames per second', () => {
    // A filter that worked per frame would trail four times as far at 15 fps.
    for (const level of LEVELS) {
      const slow = lagAfterOneSecond(smoothingConfig[level], 15)
      const fast = lagAfterOneSecond(smoothingConfig[level], 60)
      expect(slow / fast).toBeGreaterThan(1)
      expect(slow / fast).toBeLessThan(1.6)
    }
  })

  it('keeps a brisk stroke within 2% of the frame with the default setting, even at 15 fps', () => {
    for (const fps of FRAME_RATES) expect(lagAfterOneSecond(smoothingConfig.medium, fps)).toBeLessThan(0.02)
  })

  it('orders the Smoothing settings as their names say', () => {
    // More smoothing means a steadier rest and more trailing behind a stroke.
    for (const fps of FRAME_RATES) {
      const jitter = LEVELS.map((level) => jitterLeft(smoothingConfig[level], fps))
      const lag = LEVELS.map((level) => lagAfterOneSecond(smoothingConfig[level], fps))
      expect(jitter[0]).toBeGreaterThan(jitter[1])
      expect(jitter[1]).toBeGreaterThan(jitter[2])
      expect(lag[0]).toBeLessThan(lag[1])
      expect(lag[1]).toBeLessThan(lag[2])
    }
  })
})

describe('OneEuroFilter2D geometry', () => {
  // A wavy line with jitter, the kind of path a fingertip draws.
  const rand = noise(11)
  const path: Vec2[] = Array.from({ length: 90 }, (_, i) => ({
    x: 0.5 + 0.25 * Math.cos(i / 9) + rand() * 0.004,
    y: 0.5 + 0.15 * Math.sin(i / 5) + rand() * 0.004,
  }))
  const run = (points: readonly Vec2[]) => {
    const filter = new OneEuroFilter2D(smoothingConfig.medium)
    return points.map((p, i) => filter.filter(p, i * FRAME_MS))
  }

  it('smooths the same way in every direction and anywhere in the frame', () => {
    const plain = run(path)
    for (const deg of [30, 90, 137, 210]) {
      const a = (deg * Math.PI) / 180
      const shift = { x: 0.1, y: -0.2 }
      const place = (p: Vec2): Vec2 => ({
        x: Math.cos(a) * p.x - Math.sin(a) * p.y + shift.x,
        y: Math.sin(a) * p.x + Math.cos(a) * p.y + shift.y,
      })
      const moved = run(path.map(place))
      plain.forEach((p, i) => {
        expect(moved[i].x).toBeCloseTo(place(p).x, 10)
        expect(moved[i].y).toBeCloseTo(place(p).y, 10)
      })
    }
  })
})

describe('OneEuroFilter2D timing', () => {
  it('ignores a sample older than the last one and times the next step from the last good one', () => {
    const steady = new OneEuroFilter2D(options)
    const late = new OneEuroFilter2D(options)
    const first = steady.filter({ x: 0.1, y: 0.1 }, 0)
    late.filter({ x: 0.1, y: 0.1 }, 0)
    const second = steady.filter({ x: 0.2, y: 0.15 }, 33)
    late.filter({ x: 0.2, y: 0.15 }, 33)
    // A sample stamped before the last one, as from a camera that restarted.
    expect(late.filter({ x: 0.9, y: 0.9 }, 20)).toEqual(second)
    expect(late.filter({ x: 0.3, y: 0.2 }, 66)).toEqual(steady.filter({ x: 0.3, y: 0.2 }, 66))
    expect(first).toEqual({ x: 0.1, y: 0.1 })
  })

  it('uses new options from the next sample on', () => {
    const kept = new OneEuroFilter2D(smoothingConfig.high)
    const changed = new OneEuroFilter2D(smoothingConfig.high)
    for (let i = 0; i < 10; i++) {
      const p = { x: i / 30, y: 0 }
      expect(changed.filter(p, i * FRAME_MS)).toEqual(kept.filter(p, i * FRAME_MS))
    }
    changed.setOptions(smoothingConfig.low)
    const next = { x: 10 / 30, y: 0 }
    const withHigh = kept.filter(next, 10 * FRAME_MS)
    const withLow = changed.filter(next, 10 * FRAME_MS)
    // Less smoothing follows the moving point more closely.
    expect(next.x - withLow.x).toBeLessThan(next.x - withHigh.x)
  })
})
