import { afterEach, describe, expect, it, vi } from 'vitest'
import { MODEL_LABELS } from './charset.ts'

// MediaPipe needs a browser, so a stand-in takes its place: it records how
// the model is loaded and answers with scores the test chooses.
const mediapipe = vi.hoisted(() => ({
  forVisionTasks: vi.fn(async (path: string) => ({ path })),
  createFromOptions: vi.fn(),
}))
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: mediapipe.forVisionTasks },
  ImageClassifier: { createFromOptions: mediapipe.createFromOptions },
  HandLandmarker: {},
}))

/** A classifier that gives every label the score in `scores`, or a tiny one. */
function classifier(scores: Record<string, number> = {}) {
  return {
    classify: vi.fn(() => ({
      classifications: [
        {
          headIndex: 0,
          headName: '',
          categories: MODEL_LABELS.map((label, index) => ({ index, categoryName: label, displayName: '', score: scores[label] ?? 0.001 })),
        },
      ],
    })),
    close: vi.fn(),
  }
}

/** The recognizer keeps the loaded model, so each test starts from a fresh copy. */
async function load() {
  vi.resetModules()
  return import('./recognizer.ts')
}

afterEach(() => {
  mediapipe.forVisionTasks.mockClear()
  mediapipe.createFromOptions.mockReset()
})

describe('loadLetterReader', () => {
  it('loads DrawAir’s own model from this site, on the CPU, and only once', async () => {
    mediapipe.createFromOptions.mockResolvedValue(classifier())
    const { loadLetterReader, WRITING_MODEL_PATH } = await load()
    const [a, b] = await Promise.all([loadLetterReader(), loadLetterReader()])
    expect(a).toBe(b)
    expect(mediapipe.createFromOptions).toHaveBeenCalledTimes(1)
    expect(mediapipe.forVisionTasks).toHaveBeenCalledWith(`/mediapipe/${__MEDIAPIPE_VERSION__}`)
    expect(WRITING_MODEL_PATH).toBe('/models/air_writing.tflite')
    expect(mediapipe.createFromOptions.mock.calls[0][1]).toEqual({
      baseOptions: { modelAssetPath: '/models/air_writing.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE',
      maxResults: -1,
    })
  })

  it('tries again after a failed load instead of keeping the failure', async () => {
    mediapipe.createFromOptions.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(classifier())
    const { loadLetterReader } = await load()
    await expect(loadLetterReader()).rejects.toThrow('offline')
    await expect(loadLetterReader()).resolves.toBeDefined()
    expect(mediapipe.createFromOptions).toHaveBeenCalledTimes(2)
  })
})

describe('LetterReader', () => {
  it('offers the three best guesses within the chosen set, best first', async () => {
    // The model is sure of "O", but in the digits set "0" is the answer.
    mediapipe.createFromOptions.mockResolvedValue(classifier({ O: 0.6, '0': 0.25, Q: 0.05, '6': 0.04, '8': 0.02 }))
    const { loadLetterReader } = await load()
    const reader = await loadLetterReader()
    const image = { width: 28, height: 28 } as ImageData

    const digits = reader.read(image, 'digits')
    expect(digits.map((g) => g.label)).toEqual(['0', '6', '8'])
    expect(digits[0].score).toBeGreaterThan(0.7)

    // Letters with equal scores keep the model's order, so "A" comes third.
    const letters = reader.read(image, 'upper')
    expect(letters.map((g) => g.label)).toEqual(['O', 'Q', 'A'])
    expect(letters[0].score).toBeCloseTo(0.6 / (0.6 + 0.05 + 24 * 0.001), 9)
  })

  it('offers no guesses when the model gives no answer', async () => {
    const empty = { classify: vi.fn(() => ({ classifications: [] })), close: vi.fn() }
    mediapipe.createFromOptions.mockResolvedValue(empty)
    const { loadLetterReader } = await load()
    expect((await loadLetterReader()).read({ width: 28, height: 28 } as ImageData, 'upper')).toEqual([])
  })

  it('releases the model when closed', async () => {
    const model = classifier()
    mediapipe.createFromOptions.mockResolvedValue(model)
    const { loadLetterReader } = await load()
    ;(await loadLetterReader()).close()
    expect(model.close).toHaveBeenCalledTimes(1)
  })
})
