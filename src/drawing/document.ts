// A drawing is data, not pixels: a list of strokes, each a list of points with
// a tool, a color and a width. That makes undo, redo, the eraser and redrawing
// after a resize exact, and later lets the same strokes be exported or read by
// the handwriting model.
//
// Points are in "artboard" pixels. The artboard is the camera picture as it
// was shown when the first stroke began: already mirrored if the view was, so
// a drawing never flips when the mirror setting changes.

import type { Size } from '../mapping/viewMapping.ts'

export type InkTool = 'brush' | 'eraser'

export interface InkPoint {
  x: number
  y: number
}

export interface Stroke {
  tool: InkTool
  /** CSS color. Ignored by the eraser. */
  color: string
  /** Line width in artboard pixels. */
  width: number
  points: readonly InkPoint[]
}

export interface InkDocument {
  /** Size of the drawing area in artboard pixels, or null before the first stroke. */
  artboard: Size | null
  strokes: readonly Stroke[]
}

export interface InkHistory {
  present: InkDocument
  /** Earlier states, oldest first. */
  past: readonly InkDocument[]
  /** States that were undone, most recently undone last. */
  future: readonly InkDocument[]
}

export const EMPTY_DOCUMENT: InkDocument = { artboard: null, strokes: [] }

export function emptyHistory(): InkHistory {
  return { present: EMPTY_DOCUMENT, past: [], future: [] }
}

/** True when nothing visible has been drawn. */
export function isBlank(doc: InkDocument): boolean {
  return doc.strokes.every((s) => s.tool === 'eraser')
}

/** Adds a finished stroke. The first stroke also fixes the artboard size. */
export function addStroke(history: InkHistory, stroke: Stroke, artboard: Size, maxUndo: number): InkHistory {
  if (stroke.points.length === 0) return history
  // A stroke that only erases an empty drawing changes nothing.
  if (stroke.tool === 'eraser' && isBlank(history.present)) return history
  const present: InkDocument = {
    artboard: history.present.artboard ?? artboard,
    strokes: [...history.present.strokes, stroke],
  }
  return commit(history, present, maxUndo)
}

/** Clears the drawing. Returns the same history when there is nothing to clear. */
export function clearDrawing(history: InkHistory, maxUndo: number): InkHistory {
  if (history.present.strokes.length === 0) return history
  return commit(history, EMPTY_DOCUMENT, maxUndo)
}

export function undo(history: InkHistory): InkHistory {
  const previous = history.past.at(-1)
  if (!previous) return history
  return { present: previous, past: history.past.slice(0, -1), future: [...history.future, history.present] }
}

export function redo(history: InkHistory): InkHistory {
  const next = history.future.at(-1)
  if (!next) return history
  return { present: next, past: [...history.past, history.present], future: history.future.slice(0, -1) }
}

function commit(history: InkHistory, present: InkDocument, maxUndo: number): InkHistory {
  const past = [...history.past, history.present]
  // Strokes are shared between states, so each step only costs one small array.
  return { present, past: past.length > maxUndo ? past.slice(past.length - maxUndo) : past, future: [] }
}
