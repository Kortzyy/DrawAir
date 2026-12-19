import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Stroke } from '../drawing/document.ts'
import { recordingContext } from '../drawing/recordingContext.ts'
import type { Guess, LetterReader } from './recognizer.ts'

const ARTBOARD = { width: 1280, height: 720 }

/** A line from top to bottom, `height` artboard pixels tall. */
const tallLine = (height: number, top = 200): Stroke => ({
  tool: 'brush',
  color: '#22D3EE',
  width: 12,
  points: [{ x: 640, y: top }, { x: 641, y: top + height / 2 }, { x: 640, y: top + height }],
})

const GUESSES: Guess[] = [
  { label: 'I', score: 0.8 },
  { label: 'L', score: 0.15 },
  { label: 'T', score: 0.05 },
]

/**
 * readLetter makes its canvas once and keeps it, so each test loads fresh
 * copies of it and of the stores it uses, with a stand-in for the page's
 * document. `canDraw: false` is a browser without 2D canvas drawing.
 */
async function load({ canDraw = true } = {}) {
  vi.resetModules()
  const rec = recordingContext()
  const canvases: Array<{ width: number; height: number; kind?: string; options?: unknown }> = []
  vi.stubGlobal('document', {
    createElement(tag: string) {
      const canvas = {
        tag,
        width: 300,
        height: 150,
        kind: undefined as string | undefined,
        options: undefined as unknown,
        getContext(kind: string, options: unknown) {
          canvas.kind = kind
          canvas.options = options
          return canDraw ? rec.ctx : null
        },
      }
      canvases.push(canvas)
      return canvas
    },
  })
  const { readLetter, finishLetter } = await import('./readLetter.ts')
  const { useWriting } = await import('./writingStore.ts')
  const { useSettings } = await import('../state/settingsStore.ts')
  return { readLetter, finishLetter, useWriting, useSettings, rec, canvases }
}

function fakeReader(answer: Guess[] | Error) {
  const read = vi.fn((_image: unknown, _charset: string): Guess[] => {
    if (answer instanceof Error) throw answer
    return answer
  })
  const reader: LetterReader = { read, close: vi.fn() }
  return { reader, read }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('readLetter', () => {
  it('does nothing while no lines are waiting', async () => {
    const { readLetter, useWriting } = await load()
    const { reader, read } = fakeReader(GUESSES)
    readLetter(reader)
    expect(read).not.toHaveBeenCalled()
    expect(useWriting.getState().notice).toBeNull()
  })

  it('reads the lines as one letter and types the best guess in the chosen set', async () => {
    const { readLetter, useWriting, useSettings, rec } = await load()
    useSettings.setState({ charset: 'lower' })
    useWriting.getState().addStroke(tallLine(300), ARTBOARD)
    const { reader, read } = fakeReader(GUESSES)
    readLetter(reader)
    // The model was shown the 28 x 28 picture drawLetter made.
    expect(read).toHaveBeenCalledTimes(1)
    expect(read.mock.calls[0][0]).toBe(rec.images[0])
    expect(rec.named('getImageData')[0].args).toEqual([0, 0, 28, 28])
    expect(read.mock.calls[0][1]).toBe('lower')
    const state = useWriting.getState()
    expect(state.text).toBe('i')
    expect(state.last?.guesses).toEqual(GUESSES)
    expect(state.letter.strokes).toEqual([])
  })

  it('makes one 28 x 28 canvas, set up for frequent reading, and keeps it', async () => {
    const { readLetter, useWriting, canvases } = await load()
    const { reader } = fakeReader(GUESSES)
    for (let i = 0; i < 3; i++) {
      useWriting.getState().addStroke(tallLine(300), ARTBOARD)
      readLetter(reader)
    }
    expect(useWriting.getState().text).toBe('III')
    expect(canvases).toHaveLength(1)
    expect(canvases[0]).toMatchObject({ tag: 'canvas', width: 28, height: 28, kind: '2d', options: { willReadFrequently: true } })
  })

  it('ignores a letter too small to be one, and says why', async () => {
    const { readLetter, useWriting } = await load()
    // 4% of a 720-pixel-tall picture is 28.8 pixels.
    useWriting.getState().addStroke(tallLine(20), ARTBOARD)
    const { reader, read } = fakeReader(GUESSES)
    readLetter(reader)
    expect(read).not.toHaveBeenCalled()
    const state = useWriting.getState()
    expect(state.text).toBe('')
    expect(state.letter.strokes).toEqual([])
    expect(state.notice?.text).toBe('Too small to read. Write a bigger letter.')
  })

  it('reads a letter exactly at the size limit', async () => {
    const { readLetter, useWriting } = await load()
    const artboard = { width: 1000, height: 1000 }
    const { reader, read } = fakeReader(GUESSES)
    useWriting.getState().addStroke(tallLine(39), artboard)
    readLetter(reader)
    expect(read).not.toHaveBeenCalled()
    useWriting.getState().addStroke(tallLine(40), artboard)
    readLetter(reader)
    expect(read).toHaveBeenCalledTimes(1)
    expect(useWriting.getState().text).toBe('I')
  })

  it('keeps the text and asks for the letter again when the model fails', async () => {
    const { readLetter, useWriting } = await load()
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    useWriting.setState({ text: 'HELL' })
    useWriting.getState().addStroke(tallLine(300), ARTBOARD)
    readLetter(fakeReader(new Error('model crashed')).reader)
    const state = useWriting.getState()
    expect(state.text).toBe('HELL')
    expect(state.letter.strokes).toEqual([])
    expect(state.notice?.text).toBe('That letter could not be read. Please write it again.')
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it('asks for the letter again when the browser cannot draw on a canvas', async () => {
    const { readLetter, useWriting } = await load({ canDraw: false })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    useWriting.getState().addStroke(tallLine(300), ARTBOARD)
    const { reader, read } = fakeReader(GUESSES)
    readLetter(reader)
    expect(read).not.toHaveBeenCalled()
    expect(useWriting.getState().notice?.text).toBe('That letter could not be read. Please write it again.')
  })
})

describe('finishLetter', () => {
  it('types a waiting letter at once, so a key pressed next comes after it', async () => {
    const { finishLetter, useWriting } = await load()
    useWriting.getState().addStroke(tallLine(300), ARTBOARD)
    finishLetter(fakeReader(GUESSES).reader)
    expect(useWriting.getState().text).toBe('I')
  })

  it('does nothing without a model or without lines', async () => {
    const { finishLetter, useWriting } = await load()
    const { reader, read } = fakeReader(GUESSES)
    finishLetter(reader)
    expect(read).not.toHaveBeenCalled()
    useWriting.getState().addStroke(tallLine(300), ARTBOARD)
    finishLetter(null)
    expect(useWriting.getState().letter.strokes).toHaveLength(1)
    expect(useWriting.getState().text).toBe('')
  })
})
