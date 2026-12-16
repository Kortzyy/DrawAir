// Air Writing's state: the letter being written, the text typed so far and
// the guesses for the last character. src/storage/autosave.ts keeps the text
// in this browser's storage, so a reload loses nothing.

import { create } from 'zustand'
import { EMPTY_DOCUMENT, type InkDocument, type Stroke } from '../drawing/document.ts'
import type { Size } from '../mapping/viewMapping.ts'
import { type Charset, typed } from './charset.ts'
import type { Guess } from './guesses.ts'

/** The guesses for the last character typed, so a wrong one can be swapped. */
export interface LastGuesses {
  guesses: readonly Guess[]
  charset: Charset
  /** Which guess is in the text now. */
  chosen: number
}

interface WritingState {
  text: string
  last: LastGuesses | null
  /** The lines of the letter being written, in artboard pixels. */
  letter: InkDocument
  /** True while the pen is up and the letter is about to be read. */
  waiting: boolean
  /** Text removed by the last Clear, so Undo can bring it back. */
  cleared: string | null
  /** Counts clears, so the "Text cleared" message can appear after each one. */
  clears: number
  /** Counts typed characters, so the newest one can be highlighted. */
  typedCount: number
  /** A short message for the writer, such as "Copied"; `id` changes with each one. */
  notice: { text: string; id: number } | null

  addStroke: (stroke: Stroke, artboard: Size) => void
  discardLetter: () => void
  setWaiting: (waiting: boolean) => void
  /** Types the best guess and keeps the others for swapping. Clears the letter. */
  type: (guesses: readonly Guess[], charset: Charset) => void
  /** Replaces the last character with another of its guesses. */
  swap: (index: number) => void
  space: () => void
  /** Deletes the last character; returns false when there is none. */
  backspace: () => boolean
  /** The fist's delete: the letter being written if there is one, else the last character. */
  deleteBack: () => boolean
  canDelete: () => boolean
  /** Clears all text, and the letter being written; returns false when there was no text. */
  clearText: () => boolean
  undoClear: () => void
  notify: (text: string) => void
  /** Brings back the text from the last visit, unless typing has started since. */
  restoreText: (text: string) => void
}

export const useWriting = create<WritingState>()((set, get) => ({
  text: '',
  last: null,
  letter: EMPTY_DOCUMENT,
  waiting: false,
  cleared: null,
  clears: 0,
  typedCount: 0,
  notice: null,

  addStroke: (stroke, artboard) =>
    set(({ letter }) => ({
      letter: { artboard: letter.artboard ?? artboard, strokes: [...letter.strokes, stroke] },
    })),
  discardLetter: () => set({ letter: EMPTY_DOCUMENT, waiting: false }),
  setWaiting: (waiting) => set({ waiting }),

  type: (guesses, charset) => {
    if (guesses.length === 0) {
      set({ letter: EMPTY_DOCUMENT, waiting: false })
      return
    }
    set(({ text, typedCount }) => ({
      text: text + typed(guesses[0].label, charset),
      last: { guesses, charset, chosen: 0 },
      letter: EMPTY_DOCUMENT,
      waiting: false,
      typedCount: typedCount + 1,
    }))
  },
  swap: (index) => {
    const { text, last } = get()
    if (!last || index === last.chosen || !last.guesses[index] || text.length === 0) return
    set({
      text: text.slice(0, -1) + typed(last.guesses[index].label, last.charset),
      last: { ...last, chosen: index },
    })
  },
  space: () => set(({ text }) => (text.length > 0 && !text.endsWith(' ') ? { text: `${text} `, last: null } : {})),
  backspace: () => {
    const { text } = get()
    if (text.length === 0) return false
    set({ text: text.slice(0, -1), last: null })
    return true
  },
  deleteBack: () => {
    if (get().letter.strokes.length > 0) {
      get().discardLetter()
      return true
    }
    return get().backspace()
  },
  canDelete: () => get().letter.strokes.length > 0 || get().text.length > 0,
  clearText: () => {
    const { text, clears } = get()
    if (text.length === 0) return false
    set({ text: '', last: null, letter: EMPTY_DOCUMENT, waiting: false, cleared: text, clears: clears + 1 })
    return true
  },
  undoClear: () => {
    const { cleared, text, last } = get()
    if (cleared === null) return
    // As if the clear never happened: anything typed since stays, after the old text.
    set({ text: cleared + text, cleared: null, last: text.length > 0 ? last : null })
  },
  notify: (text) => set(({ notice }) => ({ notice: { text, id: (notice?.id ?? 0) + 1 } })),
  restoreText: (text) => {
    if (get().text === '' && get().typedCount === 0) set({ text })
  },
}))
