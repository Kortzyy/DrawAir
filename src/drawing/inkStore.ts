// The drawing open in the workspace, its undo history, and whether it has
// changes the gallery does not have yet. Shared by the per-frame drawing code,
// the toolbar and the gallery. src/storage/autosave.ts keeps it in this
// browser's storage, so a reload loses nothing.

import { create } from 'zustand'
import { inkConfig } from '../config/drawair.config.ts'
import type { Size } from '../mapping/viewMapping.ts'
import type { Draft } from '../storage/database.ts'
import {
  addStroke,
  clearDrawing,
  EMPTY_DOCUMENT,
  emptyHistory,
  type InkDocument,
  type InkHistory,
  type InkTool,
  isBlank,
  redo,
  type Stroke,
  undo,
} from './document.ts'

interface InkState {
  history: InkHistory
  tool: InkTool
  /** Counts clears, so the "Canvas cleared" message can appear after each one. */
  clears: number
  /** The gallery artwork this drawing was saved as or opened from, or null. */
  artworkId: string | null
  /** The drawing as it was last saved or opened. While it is shown, there is nothing new to save. */
  saved: InkDocument
  commitStroke: (stroke: Stroke, artboard: Size) => void
  /** Clears the drawing; returns false when it was already empty. */
  clear: () => boolean
  /** Undoes the last step; returns false when there was none. */
  undo: () => boolean
  redo: () => void
  setTool: (tool: InkTool) => void
  /** Starts a new, empty drawing that is not in the gallery yet. */
  startNew: () => void
  /** Shows a drawing from the gallery. Saving then updates it there. */
  open: (artworkId: string, doc: InkDocument) => void
  /** Records that `doc` was saved to the gallery as `artworkId`. */
  markSaved: (artworkId: string, doc: InkDocument) => void
  /** Forgets the gallery artwork, as when it is deleted there. The drawing stays. */
  unlink: () => void
  /** Brings back the drawing from the last visit, unless drawing has started since. */
  restore: (draft: Draft) => void
}

export const useInk = create<InkState>()((set, get) => ({
  history: emptyHistory(),
  tool: 'brush',
  clears: 0,
  artworkId: null,
  saved: EMPTY_DOCUMENT,
  commitStroke: (stroke, artboard) =>
    set(({ history }) => ({ history: addStroke(history, stroke, artboard, inkConfig.maxUndo) })),
  clear: () => {
    const { history, clears } = get()
    const next = clearDrawing(history, inkConfig.maxUndo)
    if (next === history) return false
    set({ history: next, clears: clears + 1 })
    return true
  },
  undo: () => {
    const { history } = get()
    const next = undo(history)
    if (next === history) return false
    set({ history: next })
    return true
  },
  redo: () => set(({ history }) => ({ history: redo(history) })),
  setTool: (tool) => set({ tool }),
  startNew: () => set({ history: emptyHistory(), artworkId: null, saved: EMPTY_DOCUMENT }),
  open: (artworkId, doc) => set({ history: { present: doc, past: [], future: [] }, artworkId, saved: doc }),
  markSaved: (artworkId, doc) => set({ artworkId, saved: doc }),
  unlink: () => set({ artworkId: null, saved: EMPTY_DOCUMENT }),
  restore: (draft) => {
    const { history, artworkId } = get()
    const untouched = history.present === EMPTY_DOCUMENT && history.past.length === 0 && artworkId === null
    if (!untouched) return
    set({
      history: { present: draft.doc, past: [], future: [] },
      artworkId: draft.artworkId,
      saved: draft.unsaved ? EMPTY_DOCUMENT : draft.doc,
    })
  },
}))

/** True when the drawing has something the gallery does not have yet. */
export function hasUnsavedChanges({ history, saved }: Pick<InkState, 'history' | 'saved'>): boolean {
  return history.present !== saved && !isBlank(history.present)
}
