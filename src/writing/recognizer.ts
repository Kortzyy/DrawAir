// Reads one written character with DrawAir's own model (see ml/README.md).
// MediaPipe's Image Classifier runs it from this site's own files, like the
// hand tracker: no extra library, and nothing is sent anywhere.

import { FilesetResolver, ImageClassifier } from '@mediapipe/tasks-vision'
import { writingConfig } from '../config/drawair.config.ts'
import { MEDIAPIPE_WASM_PATH } from '../vision/handTracker.ts'
import type { Charset } from './charset.ts'
import { type Guess, pickGuesses } from './guesses.ts'

export type { Guess } from './guesses.ts'

export const WRITING_MODEL_PATH = `${import.meta.env.BASE_URL}models/air_writing.tflite`

export interface LetterReader {
  /** The best guesses for the character in a model-sized picture, best first. */
  read(image: HTMLCanvasElement | OffscreenCanvas | ImageData, charset: Charset): Guess[]
  close(): void
}

let shared: Promise<LetterReader> | null = null

/** Loads the model once, on first use, and shares it. */
export function loadLetterReader(): Promise<LetterReader> {
  if (!shared) {
    shared = createLetterReader()
    shared.catch(() => {
      shared = null
    })
  }
  return shared
}

async function createLetterReader(): Promise<LetterReader> {
  const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_PATH)
  const classifier = await ImageClassifier.createFromOptions(fileset, {
    // The model is tiny (28 x 28 pixels in), so the CPU reads a letter in a
    // millisecond or two and the GPU stays free for hand tracking.
    baseOptions: { modelAssetPath: WRITING_MODEL_PATH, delegate: 'CPU' },
    runningMode: 'IMAGE',
    maxResults: -1,
  })
  return {
    read(image, charset) {
      const categories = classifier.classify(image).classifications[0]?.categories ?? []
      const scores = categories.map((c) => ({ label: c.categoryName, score: c.score }))
      return pickGuesses(scores, charset, writingConfig.guesses)
    },
    close: () => classifier.close(),
  }
}
