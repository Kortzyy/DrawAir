import { describe, expect, it } from 'vitest'
import { coverTransform, mapPoint, unmapPoint } from './viewMapping.ts'

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6)

describe('coverTransform', () => {
  it('fills a view with the same aspect ratio exactly', () => {
    const t = coverTransform({ width: 1280, height: 720 }, { width: 640, height: 360 }, false)
    close(t.drawnWidth, 640)
    close(t.drawnHeight, 360)
    close(t.offsetX, 0)
    close(t.offsetY, 0)
  })

  it('crops the sides when the view is taller than the video', () => {
    // 16:9 video in a 1:1 view: scaled to the view height, sides cropped.
    const t = coverTransform({ width: 1280, height: 720 }, { width: 720, height: 720 }, false)
    close(t.drawnHeight, 720)
    close(t.drawnWidth, 1280)
    close(t.offsetX, -280)
    close(t.offsetY, 0)
  })

  it('crops top and bottom when the view is wider than the video', () => {
    const t = coverTransform({ width: 640, height: 480 }, { width: 1600, height: 900 }, false)
    close(t.drawnWidth, 1600)
    close(t.drawnHeight, 1200)
    close(t.offsetY, -150)
  })

  it('does not divide by zero before the video has a size', () => {
    const t = coverTransform({ width: 0, height: 0 }, { width: 800, height: 600 }, true)
    expect(t).toEqual({ drawnWidth: 800, drawnHeight: 600, offsetX: 0, offsetY: 0, mirrored: true })
  })
})

describe('mapPoint', () => {
  const view = { width: 720, height: 720 }
  const video = { width: 1280, height: 720 }

  it('keeps the frame center at the view center, mirrored or not', () => {
    for (const mirrored of [false, true]) {
      const p = mapPoint(coverTransform(video, view, mirrored), 0.5, 0.5)
      close(p.x, 360)
      close(p.y, 360)
    }
  })

  it('maps corners through the crop', () => {
    const t = coverTransform(video, view, false)
    const topLeft = mapPoint(t, 0, 0)
    close(topLeft.x, -280)
    close(topLeft.y, 0)
    const bottomRight = mapPoint(t, 1, 1)
    close(bottomRight.x, 1000)
    close(bottomRight.y, 720)
  })

  it('flips x around the center when mirrored', () => {
    const plain = mapPoint(coverTransform(video, view, false), 0.25, 0.4)
    const mirrored = mapPoint(coverTransform(video, view, true), 0.25, 0.4)
    close(plain.x + mirrored.x, view.width)
    close(plain.y, mirrored.y)
  })
})

describe('unmapPoint', () => {
  it('reverses mapPoint, mirrored or not', () => {
    for (const mirrored of [false, true]) {
      const t = coverTransform({ width: 1280, height: 720 }, { width: 900, height: 900 }, mirrored)
      const view = mapPoint(t, 0.3, 0.8)
      const back = unmapPoint(t, view.x, view.y)
      close(back.x, 0.3)
      close(back.y, 0.8)
    }
  })
})

// The same rules, checked on many random camera and window sizes.
function random(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

const rand = random(42)
const between = (lo: number, hi: number) => lo + rand() * (hi - lo)
const CASES = Array.from({ length: 200 }, () => ({
  // Camera frames from 160 x 120 to 1920 x 1920 (phones send portrait frames),
  // views from a narrow phone to a wide monitor.
  source: { width: Math.round(between(160, 1920)), height: Math.round(between(120, 1920)) },
  view: { width: Math.round(between(280, 2560)), height: Math.round(between(200, 1440)) },
  mirrored: rand() < 0.5,
}))

describe('view mapping on random sizes', () => {
  it('covers the whole view, centred, with no more scaling than needed', () => {
    for (const { source, view, mirrored } of CASES) {
      const t = coverTransform(source, view, mirrored)
      expect(t.offsetX).toBeLessThanOrEqual(1e-9)
      expect(t.offsetY).toBeLessThanOrEqual(1e-9)
      expect(t.offsetX + t.drawnWidth).toBeGreaterThanOrEqual(view.width - 1e-9)
      expect(t.offsetY + t.drawnHeight).toBeGreaterThanOrEqual(view.height - 1e-9)
      close(t.offsetX + t.drawnWidth / 2, view.width / 2)
      close(t.offsetY + t.drawnHeight / 2, view.height / 2)
      // One side fits exactly; only the other is cropped.
      expect(Math.min(Math.abs(t.drawnWidth - view.width), Math.abs(t.drawnHeight - view.height))).toBeLessThan(1e-9)
    }
  })

  it('scales both directions alike, so a circle stays a circle', () => {
    for (const { source, view, mirrored } of CASES) {
      const t = coverTransform(source, view, mirrored)
      // A circle in camera pixels, around the frame centre.
      const r = Math.min(source.width, source.height) / 4
      const centre = mapPoint(t, 0.5, 0.5)
      const radii = Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6
        const p = mapPoint(t, 0.5 + (r * Math.cos(a)) / source.width, 0.5 + (r * Math.sin(a)) / source.height)
        return Math.hypot(p.x - centre.x, p.y - centre.y)
      })
      for (const radius of radii) expect(radius / radii[0]).toBeCloseTo(1, 9)
    }
  })

  it('brings every point back where it started', () => {
    for (const { source, view, mirrored } of CASES) {
      const t = coverTransform(source, view, mirrored)
      const n = { x: rand(), y: rand() }
      const there = mapPoint(t, n.x, n.y)
      const back = unmapPoint(t, there.x, there.y)
      close(back.x, n.x)
      close(back.y, n.y)
      const q = { x: rand() * view.width, y: rand() * view.height }
      const frame = unmapPoint(t, q.x, q.y)
      const again = mapPoint(t, frame.x, frame.y)
      close(again.x, q.x)
      close(again.y, q.y)
    }
  })

  it('shows the middle of the camera frame, with the shape of the view', () => {
    for (const { source, view, mirrored } of CASES) {
      const t = coverTransform(source, view, mirrored)
      const a = unmapPoint(t, 0, 0)
      const b = unmapPoint(t, view.width, view.height)
      const left = Math.min(a.x, b.x)
      const right = Math.max(a.x, b.x)
      // The visible part of the frame is inside it and centred in it...
      expect(left).toBeGreaterThanOrEqual(-1e-9)
      expect(right).toBeLessThanOrEqual(1 + 1e-9)
      close(left + right, 1)
      close(a.y + b.y, 1)
      // ...and, in camera pixels, has the view's aspect ratio.
      const visibleAspect = ((right - left) * source.width) / ((b.y - a.y) * source.height)
      expect(visibleAspect / (view.width / view.height)).toBeCloseTo(1, 9)
    }
  })
})

describe('unmapPoint before the view has a size', () => {
  it('gives a finite point instead of dividing by zero', () => {
    // The stage has not been laid out yet, so the video is drawn 0 pixels wide.
    for (const mirrored of [false, true]) {
      const t = coverTransform({ width: 1280, height: 720 }, { width: 0, height: 0 }, mirrored)
      expect(t.drawnWidth).toBe(0)
      const p = unmapPoint(t, 10, 20)
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true)
    }
  })
})
