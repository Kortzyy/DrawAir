// The drawing and its undo history, shared by the per-frame drawing code and
// the toolbar. Kept in memory for this visit; saving to a gallery comes later.

import { create } from 'zustand'
import { inkConfig } from '../config/drawair.config.ts'
import type { Size } from '../mapping/viewMapping.ts'
import {
  addStroke,
  clearDrawing,
  emptyHistory,
  type InkHistory,
  type InkTool,
  redo,
  type Stroke,
  undo,
} from './document.ts'

interface InkState {
  history: InkHistory
  tool: InkTool
  /** Counts clears, so the "Canvas cleared" message can appear after each one. */
  clears: number
  commitStroke: (stroke: Stroke, artboard: Size) => void
  /** Clears the drawing; returns false when it was already empty. */
  clear: () => boolean
  undo: () => void
  redo: () => void
  setTool: (tool: InkTool) => void
}

export const useInk = create<InkState>()((set, get) => ({
  history: emptyHistory(),
  tool: 'brush',
  clears: 0,
  commitStroke: (stroke, artboard) =>
    set(({ history }) => ({ history: addStroke(history, stroke, artboard, inkConfig.maxUndo) })),
  clear: () => {
    const { history, clears } = get()
    const next = clearDrawing(history, inkConfig.maxUndo)
    if (next === history) return false
    set({ history: next, clears: clears + 1 })
    return true
  },
  undo: () => set(({ history }) => ({ history: undo(history) })),
  redo: () => set(({ history }) => ({ history: redo(history) })),
  setTool: (tool) => set({ tool }),
}))
