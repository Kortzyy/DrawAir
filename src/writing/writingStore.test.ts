import { beforeEach, describe, expect, it } from 'vitest'
import { EMPTY_DOCUMENT, type Stroke } from '../drawing/document.ts'
import { useWriting } from './writingStore.ts'

const ARTBOARD = { width: 1280, height: 720 }
const line: Stroke = { tool: 'brush', color: '#22D3EE', width: 12, points: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }
const guesses = [
  { label: 'O', score: 0.7 },
  { label: 'D', score: 0.2 },
  { label: 'Q', score: 0.1 },
]

const state = () => useWriting.getState()

beforeEach(() => {
  useWriting.setState({
    text: '',
    last: null,
    letter: EMPTY_DOCUMENT,
    waiting: false,
    cleared: null,
    clears: 0,
    typedCount: 0,
    notice: null,
  })
})

describe('writing store', () => {
  it('collects the lines of a letter on the first line’s artboard', () => {
    state().addStroke(line, ARTBOARD)
    state().addStroke(line, { width: 640, height: 360 })
    expect(state().letter.strokes).toHaveLength(2)
    expect(state().letter.artboard).toEqual(ARTBOARD)
  })

  it('types the best guess, clears the letter and keeps the guesses', () => {
    state().addStroke(line, ARTBOARD)
    state().setWaiting(true)
    state().type(guesses, 'upper')
    expect(state().text).toBe('O')
    expect(state().letter).toBe(EMPTY_DOCUMENT)
    expect(state().waiting).toBe(false)
    expect(state().last).toEqual({ guesses, charset: 'upper', chosen: 0 })
    expect(state().typedCount).toBe(1)
  })

  it('types small letters in the small-letter set', () => {
    state().type(guesses, 'lower')
    expect(state().text).toBe('o')
    state().swap(1)
    expect(state().text).toBe('d')
  })

  it('swaps the last letter for another guess', () => {
    state().type([{ label: 'H', score: 1 }], 'upper')
    state().type(guesses, 'upper')
    state().swap(2)
    expect(state().text).toBe('HQ')
    expect(state().last?.chosen).toBe(2)
    state().swap(0)
    expect(state().text).toBe('HO')
    state().swap(5)
    expect(state().text).toBe('HO')
  })

  it('drops a letter that was not read', () => {
    state().addStroke(line, ARTBOARD)
    state().type([], 'upper')
    expect(state().text).toBe('')
    expect(state().letter).toBe(EMPTY_DOCUMENT)
  })

  it('adds single spaces between words', () => {
    state().space()
    expect(state().text).toBe('')
    state().type(guesses, 'upper')
    state().space()
    state().space()
    expect(state().text).toBe('O ')
    expect(state().last).toBeNull()
  })

  it('deletes the letter being written before the text', () => {
    state().type(guesses, 'upper')
    state().addStroke(line, ARTBOARD)
    expect(state().canDelete()).toBe(true)
    expect(state().deleteBack()).toBe(true)
    expect(state().text).toBe('O')
    expect(state().letter).toBe(EMPTY_DOCUMENT)
    expect(state().deleteBack()).toBe(true)
    expect(state().text).toBe('')
    expect(state().canDelete()).toBe(false)
    expect(state().deleteBack()).toBe(false)
  })

  it('clears the text and can bring it back', () => {
    expect(state().clearText()).toBe(false)
    state().type(guesses, 'upper')
    state().addStroke(line, ARTBOARD)
    expect(state().clearText()).toBe(true)
    expect(state().text).toBe('')
    expect(state().letter).toBe(EMPTY_DOCUMENT)
    expect(state().clears).toBe(1)
    state().undoClear()
    expect(state().text).toBe('O')
    expect(state().cleared).toBeNull()
  })

  it('keeps what was typed after a clear when the clear is undone', () => {
    state().type(guesses, 'upper')
    state().clearText()
    state().type(guesses, 'lower')
    state().undoClear()
    expect(state().text).toBe('Oo')
    expect(state().last?.charset).toBe('lower')
  })

  it('numbers its messages', () => {
    state().notify('Copied')
    state().notify('Copied')
    expect(state().notice).toEqual({ text: 'Copied', id: 2 })
  })
})
