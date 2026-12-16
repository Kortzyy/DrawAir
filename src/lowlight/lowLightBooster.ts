// The optional low-light boost, seen from the page.
//
// OpenCV.js runs in a worker of its own (lowLight.worker.ts), started only
// when the boost is switched on: it is a 13 MB download the first time, and
// the browser keeps it afterwards. Each camera frame is shrunk, sent to the
// worker, brightened there and sent back for hand detection.

import { lowLightConfig } from '../config/drawair.config.ts'

/** Where the OpenCV.js build is served from (copied there by scripts/copy-runtime-files.mjs). */
export const OPENCV_PATH = `${import.meta.env.BASE_URL}opencv/${__OPENCV_VERSION__}/opencv.js`

export interface LowLightBooster {
  /** Resolves once OpenCV has loaded in the worker; rejects if it cannot. */
  readonly ready: Promise<void>
  /**
   * Resolves with the reason once the booster has stopped for good: it failed
   * to load, a frame failed, or close() was called.
   */
  readonly stopped: Promise<Error>
  /** Returns a brighter copy of the video's current frame. The caller closes it. */
  boost(video: HTMLVideoElement): Promise<ImageBitmap>
  /** Stops the worker. Frames still on their way are rejected. */
  close(): void
}

type WorkerReply =
  | { type: 'ready' }
  | { type: 'error'; message: string }
  | { type: 'frame'; id: number; image: ImageBitmap; ms: number }
  | { type: 'frame-error'; id: number; message: string }

interface PendingFrame {
  resolve(image: ImageBitmap): void
  reject(error: Error): void
  timer: number
}

export function startLowLightBooster(): LowLightBooster {
  const pending = new Map<number, PendingFrame>()
  let nextId = 1
  let failure: Error | null = null
  let worker: Worker | null = null

  let markReady: () => void = () => {}
  let markNotReady: (error: Error) => void = () => {}
  const ready = new Promise<void>((resolve, reject) => {
    markReady = resolve
    markNotReady = reject
  })
  // Nobody may be waiting on it; the failure is reported through `stopped` too.
  ready.catch(() => {})
  let markStopped: (error: Error) => void = () => {}
  const stopped = new Promise<Error>((resolve) => {
    markStopped = resolve
  })
  const loadTimer = window.setTimeout(
    () => fail(new Error('OpenCV took too long to load. Check the connection, then switch the boost on again.')),
    lowLightConfig.loadTimeoutMs,
  )

  function fail(error: Error) {
    if (failure) return
    failure = error
    window.clearTimeout(loadTimer)
    markNotReady(error)
    for (const frame of pending.values()) {
      window.clearTimeout(frame.timer)
      frame.reject(error)
    }
    pending.clear()
    worker?.terminate()
    markStopped(error)
  }

  try {
    worker = new Worker(new URL('./lowLight.worker.ts', import.meta.url), { name: 'drawair-low-light' })
  } catch (error) {
    fail(error instanceof Error ? error : new Error('The low-light worker could not start.'))
  }

  if (worker) {
    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      const reply = event.data
      if (reply.type === 'ready') {
        window.clearTimeout(loadTimer)
        markReady()
      } else if (reply.type === 'error') {
        fail(new Error(reply.message))
      } else {
        const frame = pending.get(reply.id)
        if (!frame) {
          // Given up on already: nobody will draw it.
          if (reply.type === 'frame') reply.image.close()
          return
        }
        pending.delete(reply.id)
        window.clearTimeout(frame.timer)
        if (reply.type === 'frame') frame.resolve(reply.image)
        // A frame that OpenCV cannot handle means the next ones will fail too.
        else fail(new Error(reply.message))
      }
    }
    worker.onerror = (event: ErrorEvent) => {
      event.preventDefault()
      fail(new Error(event.message || 'The low-light worker could not start.'))
    }
    worker.postMessage({
      type: 'init',
      // The worker resolves addresses from its own file, so it gets a full one.
      opencvUrl: new URL(OPENCV_PATH, document.baseURI).href,
      exposureTarget: lowLightConfig.exposureTarget,
      maxGain: lowLightConfig.maxGain,
      clipLimit: lowLightConfig.clipLimit,
      tiles: lowLightConfig.tiles,
    })
  }

  return {
    ready,
    stopped,
    async boost(video) {
      if (failure) throw failure
      const scale = Math.min(1, lowLightConfig.width / video.videoWidth)
      const bitmap = await createImageBitmap(video, {
        resizeWidth: Math.max(1, Math.round(video.videoWidth * scale)),
        resizeHeight: Math.max(1, Math.round(video.videoHeight * scale)),
        resizeQuality: 'medium',
      })
      const target = worker
      if (failure || !target) {
        bitmap.close()
        throw failure ?? new Error('The low-light worker is not running.')
      }
      const id = nextId++
      return new Promise<ImageBitmap>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          pending.delete(id)
          fail(new Error('The low-light boost stopped answering.'))
          reject(failure)
        }, lowLightConfig.frameTimeoutMs)
        pending.set(id, { resolve, reject, timer })
        target.postMessage({ type: 'frame', id, image: bitmap }, [bitmap])
      })
    },
    close() {
      fail(new Error('The low-light boost was switched off.'))
    },
  }
}
