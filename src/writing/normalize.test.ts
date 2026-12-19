import { describe, expect, it } from 'vitest'
import { writingConfig } from '../config/drawair.config.ts'
import type { InkPoint, Stroke } from '../drawing/document.ts'
import { type DrawCall, recordingContext } from '../drawing/recordingContext.ts'
import { boundsOf, drawLetter, extentOf, placeLetter } from './normalize.ts'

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

describe('drawLetter', () => {
  const ARTBOARD = { width: 1280, height: 720 }
  const FRAME = writingConfig.modelFrame
  const line = (points: InkPoint[], tool: Stroke['tool'] = 'brush'): Stroke => ({ tool, color: '#22D3EE', width: 11.5, points })
  // An "L": a tall line and a short one, the way it would be written in the air.
  const letterL = [
    line([{ x: 600, y: 200 }, { x: 601, y: 300 }, { x: 600, y: 400 }, { x: 602, y: 500 }]),
    line([{ x: 602, y: 500 }, { x: 660, y: 499 }, { x: 720, y: 500 }]),
  ]

  /** Every point a recorded line passes through or bends towards, in model pixels. */
  const pointsOf = (calls: readonly DrawCall[]) =>
    calls.flatMap((c) => {
      const a = c.args as number[]
      if (c.name === 'moveTo' || c.name === 'lineTo' || c.name === 'arc') return [{ x: a[0], y: a[1] }]
      if (c.name === 'quadraticCurveTo') return [{ x: a[0], y: a[1] }, { x: a[2], y: a[3] }]
      return []
    })

  it('draws nothing when there are no lines', () => {
    const rec = recordingContext()
    expect(drawLetter(rec.ctx, [], ARTBOARD)).toBe(false)
    expect(drawLetter(rec.ctx, [line([])], ARTBOARD)).toBe(false)
    expect(rec.calls).toEqual([])
  })

  it('starts from a black picture the size of the model frame', () => {
    const rec = recordingContext()
    expect(drawLetter(rec.ctx, letterL, ARTBOARD)).toBe(true)
    const first = rec.named('fillRect', 'stroke', 'fill')[0]
    expect(first.name).toBe('fillRect')
    expect(first.args).toEqual([0, 0, FRAME, FRAME])
    expect(first.style.fillStyle).toBe('#000')
    expect(first.style.globalCompositeOperation).toBe('source-over')
  })

  it('draws every line in white at the model line width, whatever its own color and width', () => {
    const rec = recordingContext()
    drawLetter(rec.ctx, letterL, ARTBOARD)
    const strokes = rec.named('stroke')
    expect(strokes).toHaveLength(2)
    for (const s of strokes) {
      expect(s.style.strokeStyle).toBe('#fff')
      expect(s.style.lineWidth).toBeCloseTo(writingConfig.modelLineWidth, 9)
      expect(s.style.lineCap).toBe('round')
      expect(s.style.globalCompositeOperation).toBe('source-over')
    }
  })

  it('leaves out eraser lines', () => {
    const rec = recordingContext()
    drawLetter(rec.ctx, [...letterL, line([{ x: 610, y: 300 }, { x: 640, y: 320 }], 'eraser')], ARTBOARD)
    expect(rec.named('stroke')).toHaveLength(2)
    expect(rec.calls.some((c) => c.style.globalCompositeOperation === 'destination-out')).toBe(false)
  })

  it('centres the letter and fits its longer side, ink included, to the model box', () => {
    const rec = recordingContext()
    drawLetter(rec.ctx, letterL, ARTBOARD)
    const points = pointsOf(rec.calls)
    const box = boundsOf([{ points }])!
    expect((box.minX + box.maxX) / 2).toBeCloseTo(FRAME / 2, 9)
    expect((box.minY + box.maxY) / 2).toBeCloseTo(FRAME / 2, 9)
    // The 300-pixel-tall L spans the box minus one line width, so its ink fills the box.
    expect(box.maxY - box.minY).toBeCloseTo(writingConfig.modelBox - writingConfig.modelLineWidth, 9)
  })

  it('draws the same picture however big the letter is and wherever it was written', () => {
    const draw = (strokes: Stroke[]) => {
      const rec = recordingContext()
      drawLetter(rec.ctx, strokes, ARTBOARD)
      return { points: pointsOf(rec.calls), widths: rec.named('stroke').map((c) => c.style.lineWidth) }
    }
    const plain = draw(letterL)
    for (const [scale, dx, dy] of [[0.25, -400, -100], [2, -700, -350], [0.5, 350, 210]]) {
      const moved = draw(letterL.map((s) => ({ ...s, points: s.points.map((p) => ({ x: p.x * scale + dx, y: p.y * scale + dy })) })))
      expect(moved.widths).toEqual(plain.widths.map(() => expect.closeTo(writingConfig.modelLineWidth, 9)))
      moved.points.forEach((p, i) => {
        expect(p.x).toBeCloseTo(plain.points[i].x, 9)
        expect(p.y).toBeCloseTo(plain.points[i].y, 9)
      })
    }
  })

  it('puts a single dot in the middle at the model line width', () => {
    const rec = recordingContext()
    drawLetter(rec.ctx, [line([{ x: 100, y: 650 }])], ARTBOARD)
    const [arc] = rec.named('arc')
    const [x, y, radius] = arc.args as number[]
    expect(x).toBeCloseTo(FRAME / 2, 9)
    expect(y).toBeCloseTo(FRAME / 2, 9)
    expect(radius).toBeCloseTo(writingConfig.modelLineWidth / 2, 9)
    expect(rec.named('fill').at(-1)?.style.fillStyle).toBe('#fff')
  })
})
