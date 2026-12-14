import { describe, expect, it } from 'vitest'
import { addStroke, clearDrawing, emptyHistory, isBlank, redo, type Stroke, undo } from './document.ts'

const ARTBOARD = { width: 1280, height: 720 }
const line = (x: number, tool: Stroke['tool'] = 'brush'): Stroke => ({
  tool,
  color: '#22D3EE',
  width: 8,
  points: [
    { x, y: 10 },
    { x: x + 50, y: 60 },
  ],
})

describe('drawing history', () => {
  it('adds strokes and fixes the artboard with the first one', () => {
    let h = addStroke(emptyHistory(), line(0), ARTBOARD, 100)
    h = addStroke(h, line(100), { width: 640, height: 480 }, 100)
    expect(h.present.strokes).toHaveLength(2)
    expect(h.present.artboard).toEqual(ARTBOARD)
    expect(h.past).toHaveLength(2)
  })

  it('undoes and redoes in order', () => {
    let h = addStroke(emptyHistory(), line(0), ARTBOARD, 100)
    h = addStroke(h, line(100), ARTBOARD, 100)
    h = undo(h)
    expect(h.present.strokes).toHaveLength(1)
    h = undo(h)
    expect(h.present.strokes).toHaveLength(0)
    expect(undo(h)).toBe(h)
    h = redo(redo(h))
    expect(h.present.strokes).toHaveLength(2)
    expect(redo(h)).toBe(h)
  })

  it('forgets undone steps once something new is drawn', () => {
    let h = addStroke(emptyHistory(), line(0), ARTBOARD, 100)
    h = undo(h)
    h = addStroke(h, line(200), ARTBOARD, 100)
    expect(h.future).toHaveLength(0)
    expect(h.present.strokes[0].points[0].x).toBe(200)
  })

  it('clears in one step that can be undone', () => {
    let h = addStroke(emptyHistory(), line(0), ARTBOARD, 100)
    h = addStroke(h, line(100), ARTBOARD, 100)
    h = clearDrawing(h, 100)
    expect(h.present.strokes).toHaveLength(0)
    h = undo(h)
    expect(h.present.strokes).toHaveLength(2)
  })

  it('does not record a clear of an empty drawing', () => {
    const h = emptyHistory()
    expect(clearDrawing(h, 100)).toBe(h)
  })

  it('ignores empty strokes and erasing an empty drawing', () => {
    const h = emptyHistory()
    expect(addStroke(h, { ...line(0), points: [] }, ARTBOARD, 100)).toBe(h)
    expect(addStroke(h, line(0, 'eraser'), ARTBOARD, 100)).toBe(h)
  })

  it('keeps at most the configured number of undo steps', () => {
    let h = emptyHistory()
    for (let i = 0; i < 8; i++) h = addStroke(h, line(i), ARTBOARD, 5)
    expect(h.past).toHaveLength(5)
    for (let i = 0; i < 10; i++) h = undo(h)
    expect(h.present.strokes).toHaveLength(3)
  })

  it('treats a drawing of eraser strokes only as blank', () => {
    expect(isBlank({ artboard: ARTBOARD, strokes: [line(0, 'eraser')] })).toBe(true)
    expect(isBlank({ artboard: ARTBOARD, strokes: [line(0, 'eraser'), line(10)] })).toBe(false)
  })
})
