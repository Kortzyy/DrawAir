// Drawings are stored compactly: each stroke's points as one Float32Array of
// x, y pairs, which IndexedDB keeps far smaller and copies far faster than
// thousands of little objects. Whatever is read back is checked first, so a
// damaged record, or one from a later version of DrawAir, cannot break the app.

import type { InkDocument, InkPoint, InkTool, Stroke } from '../drawing/document.ts'
import type { Size } from '../mapping/viewMapping.ts'

export interface StoredStroke {
  tool: InkTool
  color: string
  width: number
  /** x0, y0, x1, y1, … in artboard pixels. */
  xy: Float32Array
}

export interface StoredDocument {
  /** The format's version. */
  v: 1
  artboard: Size | null
  strokes: StoredStroke[]
}

export function packDocument(doc: InkDocument): StoredDocument {
  return {
    v: 1,
    artboard: doc.artboard ? { width: doc.artboard.width, height: doc.artboard.height } : null,
    strokes: doc.strokes.map((stroke) => {
      const xy = new Float32Array(stroke.points.length * 2)
      stroke.points.forEach((p, i) => {
        xy[i * 2] = p.x
        xy[i * 2 + 1] = p.y
      })
      return { tool: stroke.tool, color: stroke.color, width: stroke.width, xy }
    }),
  }
}

/** The drawing in a stored record, or null if the record is not a drawing this version can show. */
export function unpackDocument(value: unknown): InkDocument | null {
  if (!isObject(value) || value.v !== 1 || !Array.isArray(value.strokes)) return null
  const artboard = value.artboard === null ? null : sizeOf(value.artboard)
  if (artboard === undefined) return null
  const strokes: Stroke[] = []
  for (const stored of value.strokes) {
    const stroke = strokeOf(stored)
    // A stroke that cannot be read is left out; the rest of the drawing still shows.
    if (stroke) strokes.push(stroke)
  }
  if (strokes.length > 0 && !artboard) return null
  return { artboard, strokes }
}

function strokeOf(value: unknown): Stroke | null {
  if (!isObject(value)) return null
  const { tool, color, width, xy } = value
  if (tool !== 'brush' && tool !== 'eraser') return null
  if (typeof color !== 'string' || !/^#[0-9a-f]{3,8}$/i.test(color)) return null
  if (typeof width !== 'number' || !Number.isFinite(width) || width <= 0) return null
  if (!(xy instanceof Float32Array) || xy.length < 2 || xy.length % 2 !== 0) return null
  const points: InkPoint[] = []
  for (let i = 0; i < xy.length; i += 2) {
    if (!Number.isFinite(xy[i]) || !Number.isFinite(xy[i + 1])) return null
    points.push({ x: xy[i], y: xy[i + 1] })
  }
  return { tool, color, width, points }
}

/** A valid size, or undefined. */
function sizeOf(value: unknown): Size | undefined {
  if (!isObject(value)) return undefined
  const { width, height } = value
  if (typeof width !== 'number' || typeof height !== 'number') return undefined
  if (!(width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height))) return undefined
  return { width, height }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
