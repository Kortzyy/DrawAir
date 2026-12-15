import { describe, expect, it } from 'vitest'
import { boundsOf, extentOf, placeLetter } from './normalize.ts'

const options = { frame: 28, box: 20, lineWidth: 2 }

describe('letter placement', () => {
  it('finds the box around every line', () => {
    const bounds = boundsOf([
      { points: [{ x: 10, y: 40 }, { x: 30, y: 100 }] },
      { points: [{ x: 50, y: 60 }] },
    ])
    expect(bounds).toEqual({ minX: 10, minY: 40, maxX: 50, maxY: 100 })
    expect(extentOf(bounds!)).toBe(60)
    expect(boundsOf([])).toBeNull()
    expect(boundsOf([{ points: [] }])).toBeNull()
  })

  it('fits the longer side, line width included, to the box and centres the letter', () => {
    const bounds = { minX: 100, minY: 200, maxX: 140, maxY: 290 }
    const { scale, dx, dy } = placeLetter(bounds, options)
    // 90 pixels tall: the ink, 18 + 2 pixels, fills the 20-pixel box.
    expect(scale).toBeCloseTo(18 / 90)
    const centre = (x: number, y: number) => ({ x: x * scale + dx, y: y * scale + dy })
    expect(centre(120, 245).x).toBeCloseTo(14)
    expect(centre(120, 245).y).toBeCloseTo(14)
    expect(centre(120, 200).y).toBeCloseTo(5)
    expect(centre(120, 290).y).toBeCloseTo(23)
  })

  it('keeps a single dot in the middle', () => {
    const { dx, dy, scale } = placeLetter({ minX: 50, minY: 50, maxX: 50, maxY: 50 }, options)
    expect(scale).toBe(1)
    expect(50 * scale + dx).toBe(14)
    expect(50 * scale + dy).toBe(14)
  })
})
