// Runs hand detection on each new camera frame.
//
// requestVideoFrameCallback fires once for every new video frame, so no frame
// is analysed twice and none is waited for. Browsers without it fall back to
// requestAnimationFrame and skip repaints where the video time has not moved.
//
// With the low-light boost on, a frame first goes to the boost worker and is
// analysed when its brighter copy comes back. Frames that arrive meanwhile
// are skipped, so the boost can slow tracking down but never queue it up.

import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import type { HandTracker } from './handTracker.ts'

export interface FrameTiming {
  /** performance.now() when the frame was taken for analysis. */
  startedAt: number
  /** How long detection took, in milliseconds. */
  detectMs: number
  /** How long the low-light boost took, from taking the frame to its brighter copy; null when off. */
  boostMs: number | null
  /** When the camera captured the frame, on the performance.now() clock, if the browser says. */
  captureTime: number | null
  /** How many frames the video element has shown so far, if the browser says. */
  presentedFrames: number | null
}

/** Makes a brighter copy of the video's current frame (the low-light boost). */
export interface FrameBooster {
  boost(video: HTMLVideoElement): Promise<ImageBitmap>
}

export interface TrackingLoopCallbacks {
  /**
   * Called with every analysed frame. `boosted` is the brighter copy that was
   * analysed when the boost is on, and is closed right after this call.
   */
  onResult(result: HandLandmarkerResult, timing: FrameTiming, boosted: ImageBitmap | null): void
  /** Called once if detection or drawing throws. The loop has stopped by then. */
  onError(error: unknown): void
}

interface FrameMetadata {
  captureTime?: number
  presentedFrames?: number
}

/**
 * Starts the loop and returns a function that stops it. `booster` is asked
 * on every frame, so the boost can be switched on and off while it runs.
 */
export function startTrackingLoop(
  video: HTMLVideoElement,
  tracker: HandTracker,
  callbacks: TrackingLoopCallbacks,
  booster: () => FrameBooster | null = () => null,
): () => void {
  let stopped = false
  let frameRequest = 0
  let lastVideoTime = -1
  // A frame is with the boost worker.
  let boosting = false
  const perVideoFrame = typeof video.requestVideoFrameCallback === 'function'

  const detect = (
    image: HTMLVideoElement | ImageBitmap,
    startedAt: number,
    metadata: FrameMetadata | null,
    boost: { image: ImageBitmap; ms: number } | null,
  ) => {
    try {
      const detectStart = performance.now()
      const result = tracker.detect(image, startedAt)
      const detectMs = performance.now() - detectStart
      callbacks.onResult(
        result,
        {
          startedAt,
          detectMs,
          boostMs: boost?.ms ?? null,
          captureTime: metadata?.captureTime ?? null,
          presentedFrames: metadata?.presentedFrames ?? null,
        },
        boost?.image ?? null,
      )
    } catch (error) {
      stopped = true
      callbacks.onError(error)
    }
  }

  const analyse = (metadata: FrameMetadata | null) => {
    if (boosting) return
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0) return
    const startedAt = performance.now()
    const boost = booster()
    if (!boost) {
      detect(video, startedAt, metadata, null)
      return
    }
    boosting = true
    boost.boost(video).then(
      (image) => {
        boosting = false
        if (!stopped) detect(image, startedAt, metadata, { image, ms: performance.now() - startedAt })
        image.close()
      },
      () => {
        // The booster reports its own failure. This frame is not lost: the
        // picture as it is now is analysed instead.
        boosting = false
        if (!stopped && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          detect(video, performance.now(), null, null)
        }
      },
    )
  }

  const onVideoFrame = (_now: number, metadata: VideoFrameCallbackMetadata) => {
    if (stopped) return
    analyse(metadata)
    if (!stopped) frameRequest = video.requestVideoFrameCallback(onVideoFrame)
  }

  const onAnimationFrame = () => {
    if (stopped) return
    if (video.currentTime !== lastVideoTime && !boosting) {
      lastVideoTime = video.currentTime
      analyse(null)
    }
    if (!stopped) frameRequest = requestAnimationFrame(onAnimationFrame)
  }

  frameRequest = perVideoFrame
    ? video.requestVideoFrameCallback(onVideoFrame)
    : requestAnimationFrame(onAnimationFrame)

  return () => {
    stopped = true
    if (perVideoFrame) video.cancelVideoFrameCallback(frameRequest)
    else cancelAnimationFrame(frameRequest)
  }
}
