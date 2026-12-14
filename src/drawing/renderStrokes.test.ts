import { describe, expect, it } from 'vitest'
import type { Stroke } from './document.ts'
import { artboardTransform, drawStroke } from './renderStrokes.ts'

/** Records what a stroke asks the canvas to do. */
function recorder() {
  const calls: string[] = []
  const ctx = {
    globalCompositeOperation: 'source-over',
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 0,
    lineCap: '',
    lineJoin: '',
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    beginPath: () => calls.push('beginPath'),
    moveTo: (x: number, y: number) => calls.push(`moveTo ${x} ${y}`),
    lineTo: (x: number, y: number) => calls.push(`lineTo ${x} ${y}`),
    quadraticCurveTo: () => calls.push('curve'),
    arc: (x: number, y: number, r: number) => calls.push(`arc ${x} ${y} ${r}`),
    stroke: () => calls.push('stroke'),
    fill: () => calls.push('fill'),
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, state: ctx }
}

const ARTBOARD = { width: 1280, height: 720 }
const stroke = (points: Array<[number, number]>, tool: Stroke['tool'] = 'brush'): Stroke => ({
  tool,
  color: '#F472B6',
  width: 10,
  points: points.map(([x, y]) => ({ x, y })),
})

describe('drawStroke', () => {
  it('scales points and width from the artboard to the view', () => {
    const { ctx, calls, state } = recorder()
    // Half-size view: everything is drawn at half scale.
    const t = artboardTransform(ARTBOARD, { width: 640, height: 360 })
    drawStroke(ctx, stroke([[100, 100], [300, 200]]), ARTBOARD, t)
    expect(calls).toContain('moveTo 50 50')
    expect(calls).toContain('lineTo 150 100')
    expect(state.lineWidth).toBe(5)
    expect(state.strokeStyle).toBe('#F472B6')
  })

  it('smooths longer lines with curves', () => {
    const { ctx, calls } = recorder()
    drawStroke(ctx, stroke([[0, 0], [10, 10], [20, 0], [30, 10]]), ARTBOARD, artboardTransform(ARTBOARD, ARTBOARD))
    expect(calls.filter((c) => c === 'curve')).toHaveLength(2)
  })

  it('draws a single point as a dot', () => {
    const { ctx, calls } = recorder()
    drawStroke(ctx, stroke([[100, 100]]), ARTBOARD, artboardTransform(ARTBOARD, ARTBOARD))
    expect(calls).toContain('arc 100 100 5')
    expect(calls).toContain('fill')
  })

  it('erases instead of painting with the eraser', () => {
    const { ctx, state } = recorder()
    drawStroke(ctx, stroke([[0, 0], [5, 5]], 'eraser'), ARTBOARD, artboardTransform(ARTBOARD, ARTBOARD))
    expect(state.globalCompositeOperation).toBe('destination-out')
  })

  it('draws nothing for an empty stroke', () => {
    const { ctx, calls } = recorder()
    drawStroke(ctx, stroke([]), ARTBOARD, artboardTransform(ARTBOARD, ARTBOARD))
    expect(calls).toEqual([])
  })
})
