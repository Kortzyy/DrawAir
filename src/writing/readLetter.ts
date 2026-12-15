// Reads the letter being written and types it.

import { writingConfig } from '../config/drawair.config.ts'
import { useSettings } from '../state/settingsStore.ts'
import { boundsOf, drawLetter, extentOf } from './normalize.ts'
import type { LetterReader } from './recognizer.ts'
import { useWriting } from './writingStore.ts'

let letterContext: CanvasRenderingContext2D | null = null

/** The small picture the model reads, made once. */
function letterCanvas(): CanvasRenderingContext2D {
  if (!letterContext) {
    const canvas = document.createElement('canvas')
    canvas.width = writingConfig.modelFrame
    canvas.height = writingConfig.modelFrame
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('This browser cannot draw on a canvas.')
    letterContext = ctx
  }
  return letterContext
}

/**
 * Reads the lines written so far as one character and types the best guess.
 * Does nothing when no lines are waiting.
 */
export function readLetter(reader: LetterReader): void {
  const writing = useWriting.getState()
  const { letter } = writing
  const bounds = boundsOf(letter.strokes)
  const artboard = letter.artboard
  if (!bounds || !artboard) return
  if (extentOf(bounds) < writingConfig.minLetterShare * artboard.height) {
    // Too small to be a letter: most likely the finger twitched.
    writing.discardLetter()
    writing.notify('Too small to read. Write a bigger letter.')
    return
  }
  const size = writingConfig.modelFrame
  const charset = useSettings.getState().charset
  try {
    const ctx = letterCanvas()
    drawLetter(ctx, letter.strokes, artboard)
    writing.type(reader.read(ctx.getImageData(0, 0, size, size), charset), charset)
  } catch (error) {
    console.error('DrawAir: could not read the letter.', error)
    writing.discardLetter()
    writing.notify('That letter could not be read. Please write it again.')
  }
}

/**
 * Types a letter whose lines are still waiting for the pause, so a key
 * pressed right after writing (Space, Copy) comes after the letter.
 */
export function finishLetter(reader: LetterReader | null): void {
  if (reader && useWriting.getState().letter.strokes.length > 0) readLetter(reader)
}
