// Loads MediaPipe's Hand Landmarker once and shares it.
//
// The runtime (WebAssembly) and the model are served by DrawAir itself, from
// /mediapipe/<version>/ and /models/, so tracking never depends on another
// server and keeps working offline once the files are cached.

import { FilesetResolver, HandLandmarker, type HandLandmarkerResult, type ImageSource } from '@mediapipe/tasks-vision'
import { trackingConfig } from '../config/drawair.config.ts'
import { isSoftwareRenderer, webglRendererName } from './gpuInfo.ts'

export type Delegate = 'GPU' | 'CPU'

export interface HandTracker {
  readonly delegate: Delegate
  /** Why the CPU is used when it was not asked for, in plain words; otherwise null. */
  readonly cpuReason: string | null
  /** Detects hands in a camera frame: the video itself, or a boosted copy. Timestamps must increase. */
  detect(image: ImageSource, timestampMs: number): HandLandmarkerResult
  /**
   * Sets how sure MediaPipe must be to report a hand (Settings: sensitivity),
   * for detection, presence and tracking alike.
   */
  setConfidence(confidence: number): Promise<void>
  close(): void
}

const base = import.meta.env.BASE_URL
export const MEDIAPIPE_WASM_PATH = `${base}mediapipe/${__MEDIAPIPE_VERSION__}`
export const HAND_MODEL_PATH = `${base}models/hand_landmarker.task`

const shared = new Map<Delegate | 'auto', Promise<HandTracker>>()

/**
 * Returns the shared tracker, creating it on first use. 'auto' uses the GPU
 * when the browser has a real one, and the CPU otherwise or if the GPU fails.
 */
export function loadHandTracker(preference: Delegate | 'auto' = 'auto'): Promise<HandTracker> {
  let pending = shared.get(preference)
  if (!pending) {
    pending = createHandTracker(preference)
    pending.catch(() => shared.delete(preference))
    shared.set(preference, pending)
  }
  return pending
}

async function createHandTracker(preference: Delegate | 'auto'): Promise<HandTracker> {
  const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_PATH)

  const create = (delegate: Delegate) =>
    HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: HAND_MODEL_PATH, delegate },
      runningMode: 'VIDEO',
      numHands: trackingConfig.numHands,
      // MediaPipe's default; useHandTracking applies the chosen sensitivity.
      minHandDetectionConfidence: trackingConfig.confidence.medium,
      minHandPresenceConfidence: trackingConfig.confidence.medium,
      minTrackingConfidence: trackingConfig.confidence.medium,
    })

  let delegate: Delegate = preference === 'CPU' ? 'CPU' : 'GPU'
  let cpuReason: string | null = null
  if (preference === 'auto' && isSoftwareRenderer(webglRendererName())) {
    delegate = 'CPU'
    cpuReason = 'This browser has no hardware graphics acceleration, so the processor is faster.'
  }
  let landmarker: HandLandmarker
  try {
    landmarker = await create(delegate)
  } catch (error) {
    if (preference !== 'auto' || delegate === 'CPU') throw error
    console.warn('DrawAir: GPU hand tracking unavailable, using the CPU instead.', error)
    delegate = 'CPU'
    cpuReason = 'The graphics card could not run hand tracking, so the processor is used.'
    landmarker = await create(delegate)
  }

  let lastTimestamp = -1
  let closed = false
  return {
    delegate,
    cpuReason,
    detect(image, timestampMs) {
      // MediaPipe requires strictly increasing timestamps in video mode.
      const timestamp = Math.max(Math.round(timestampMs), lastTimestamp + 1)
      lastTimestamp = timestamp
      return landmarker.detectForVideo(image, timestamp)
    },
    setConfidence(confidence) {
      return landmarker.setOptions({
        minHandDetectionConfidence: confidence,
        minHandPresenceConfidence: confidence,
        minTrackingConfidence: confidence,
      })
    },
    close() {
      // A second call must not drop a newer tracker that has taken this one's place.
      if (closed) return
      closed = true
      landmarker.close()
      // The next loadHandTracker() call with this preference builds a new one.
      shared.delete(preference)
    },
  }
}
