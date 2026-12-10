// Loads MediaPipe's Hand Landmarker once and shares it.
//
// The runtime (WebAssembly) and the model are served by DrawAir itself, from
// /mediapipe/<version>/ and /models/, so tracking never depends on another
// server and keeps working offline once the files are cached.

import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { trackingConfig } from '../config/drawair.config.ts'
import { isSoftwareRenderer, webglRendererName } from './gpuInfo.ts'

export type Delegate = 'GPU' | 'CPU'

export interface HandTracker {
  readonly delegate: Delegate
  /** Why the CPU is used when it was not asked for, in plain words; otherwise null. */
  readonly cpuReason: string | null
  /** Detects hands in the current video frame. Timestamps must increase. */
  detect(video: HTMLVideoElement, timestampMs: number): HandLandmarkerResult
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
      minHandDetectionConfidence: trackingConfig.minHandDetectionConfidence,
      minHandPresenceConfidence: trackingConfig.minHandPresenceConfidence,
      minTrackingConfidence: trackingConfig.minTrackingConfidence,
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
  return {
    delegate,
    cpuReason,
    detect(video, timestampMs) {
      // MediaPipe requires strictly increasing timestamps in video mode.
      const timestamp = Math.max(Math.round(timestampMs), lastTimestamp + 1)
      lastTimestamp = timestamp
      return landmarker.detectForVideo(video, timestamp)
    },
    close() {
      landmarker.close()
      // The next loadHandTracker() call with this preference builds a new one.
      shared.delete(preference)
    },
  }
}
