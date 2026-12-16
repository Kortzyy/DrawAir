import { beforeEach, describe, expect, it } from 'vitest'
import { EMPTY_DOCUMENT, type InkDocument, type Stroke } from './document.ts'
import { hasUnsavedChanges, useInk } from './inkStore.ts'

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
const unsaved = () => hasUnsavedChanges(useInk.getState())
const present = () => useInk.getState().history.present

describe('the workspace drawing and the gallery', () => {
  beforeEach(() => {
    useInk.setState(useInk.getInitialState(), true)
  })

  it('has nothing to save while blank, even with eraser lines', () => {
    expect(unsaved()).toBe(false)
    useInk.getState().commitStroke(line(0, 'eraser'), ARTBOARD)
    expect(unsaved()).toBe(false)
  })

  it('has something to save after a line, until it is saved', () => {
    useInk.getState().commitStroke(line(0), ARTBOARD)
    expect(unsaved()).toBe(true)
    useInk.getState().markSaved('a', present())
    expect(useInk.getState().artworkId).toBe('a')
    expect(unsaved()).toBe(false)
    useInk.getState().commitStroke(line(100), ARTBOARD)
    expect(unsaved()).toBe(true)
  })

  it('counts undoing back to the saved drawing as nothing new', () => {
    useInk.getState().commitStroke(line(0), ARTBOARD)
    useInk.getState().markSaved('a', present())
    useInk.getState().commitStroke(line(100), ARTBOARD)
    useInk.getState().undo()
    expect(unsaved()).toBe(false)
  })

  it('opens a drawing from the gallery with a fresh history', () => {
    useInk.getState().commitStroke(line(0), ARTBOARD)
    const doc: InkDocument = { artboard: ARTBOARD, strokes: [line(300)] }
    useInk.getState().open('b', doc)
    const { history, artworkId } = useInk.getState()
    expect(history).toEqual({ present: doc, past: [], future: [] })
    expect(artworkId).toBe('b')
    expect(unsaved()).toBe(false)
  })

  it('starts a new drawing that is not in the gallery', () => {
    useInk.getState().open('b', { artboard: ARTBOARD, strokes: [line(300)] })
    useInk.getState().startNew()
    expect(useInk.getState().artworkId).toBeNull()
    expect(present()).toBe(EMPTY_DOCUMENT)
    expect(useInk.getState().history.past).toEqual([])
  })

  it('keeps the drawing, unsaved, when its gallery copy is deleted', () => {
    useInk.getState().open('b', { artboard: ARTBOARD, strokes: [line(300)] })
    useInk.getState().unlink()
    expect(useInk.getState().artworkId).toBeNull()
    expect(present().strokes).toHaveLength(1)
    expect(unsaved()).toBe(true)
  })

  it('brings back the last visit’s drawing, saved or not', () => {
    const doc: InkDocument = { artboard: ARTBOARD, strokes: [line(300)] }
    useInk.getState().restore({ doc, artworkId: 'c', unsaved: false })
    expect(present()).toBe(doc)
    expect(useInk.getState().artworkId).toBe('c')
    expect(unsaved()).toBe(false)

    useInk.setState(useInk.getInitialState(), true)
    useInk.getState().restore({ doc, artworkId: 'c', unsaved: true })
    expect(unsaved()).toBe(true)
  })

  it('does not overwrite a drawing begun before the last visit’s came back', () => {
    useInk.getState().commitStroke(line(0), ARTBOARD)
    const mine = present()
    useInk.getState().restore({ doc: { artboard: ARTBOARD, strokes: [line(300)] }, artworkId: 'c', unsaved: false })
    expect(present()).toBe(mine)
    expect(useInk.getState().artworkId).toBeNull()
  })
})
