import { describe, expect, it } from 'vitest'
import { EMPTY_DOCUMENT, type InkDocument } from '../drawing/document.ts'
import { packDocument, unpackDocument } from './packing.ts'

const drawing: InkDocument = {
  artboard: { width: 1280, height: 720 },
  strokes: [
    {
      tool: 'brush',
      color: '#22D3EE',
      width: 8,
      points: [
        { x: 10, y: 20 },
        { x: 30.5, y: 40.25 },
      ],
    },
    { tool: 'eraser', color: '#FFFFFF', width: 24, points: [{ x: 15, y: 25 }] },
  ],
}

describe('stored drawings', () => {
  it('pack each line into one array of numbers and come back the same', () => {
    const packed = packDocument(drawing)
    expect(packed.v).toBe(1)
    expect(packed.strokes[0].xy).toEqual(new Float32Array([10, 20, 30.5, 40.25]))
    expect(unpackDocument(packed)).toEqual(drawing)
  })

  it('keep an empty drawing empty', () => {
    expect(unpackDocument(packDocument(EMPTY_DOCUMENT))).toEqual(EMPTY_DOCUMENT)
  })

  it('refuse records that are not drawings, or come from a later version', () => {
    expect(unpackDocument(null)).toBeNull()
    expect(unpackDocument('drawing')).toBeNull()
    expect(unpackDocument({ ...packDocument(drawing), v: 2 })).toBeNull()
    expect(unpackDocument({ v: 1, artboard: { width: 0, height: 720 }, strokes: [] })).toBeNull()
  })

  it('leave out a damaged line and keep the rest', () => {
    const packed = packDocument(drawing)
    const damaged = [
      { ...packed.strokes[0], tool: 'spray' },
      { ...packed.strokes[0], color: 'url(javascript:alert(1))' },
      { ...packed.strokes[0], width: -1 },
      { ...packed.strokes[0], xy: [10, 20] },
      { ...packed.strokes[0], xy: new Float32Array([10, 20, 30]) },
      { ...packed.strokes[0], xy: new Float32Array([10, Number.NaN]) },
    ]
    const doc = unpackDocument({ ...packed, strokes: [...damaged, packed.strokes[1]] })
    expect(doc?.strokes).toEqual([drawing.strokes[1]])
  })

  it('refuse lines without the size of the drawing they belong to', () => {
    expect(unpackDocument({ ...packDocument(drawing), artboard: null })).toBeNull()
  })
})
