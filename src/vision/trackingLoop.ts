// Runs hand detection on each new camera frame.
//
// requestVideoFrameCallback fires once for every new video frame, so no frame
// is analysed twice and none is waited for. Browsers without it fall back to
// requestAnimationFrame and skip repaints where the video time has not moved.

import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import type { HandTracker } from './handTracker.ts'

export interface FrameTiming {
  /** performance.now() just before detection started. */
  startedAt: number
  /** How long detection took, in milliseconds. */
  detectMs: number
  /** When the camera captured the frame, on the performance.now() clock, if the browser says. */
  captureTime: number | null
  /** How many frames the video element has shown so far, if the browser says. */
  presentedFrames: number | null
}

export interface TrackingLoopCallbacks {
  onResult(result: HandLandmarkerResult, timing: FrameTiming): void
  /** Called once if detection or drawing throws. The loop has stopped by then. */
  onError(error: unknown): void
}

interface FrameMetadata {
  captureTime?: number
  presentedFrames?: number
}

/** Starts the loop and returns a function that stops it. */
export function startTrackingLoop(
  video: HTMLVideoElement,
  tracker: HandTracker,
  callbacks: TrackingLoopCallbacks,
): () => void {
  let stopped = false
  let frameRequest = 0
  let lastVideoTime = -1
  const perVideoFrame = typeof video.requestVideoFrameCallback === 'function'

  const analyse = (metadata: FrameMetadata | null) => {
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0) return
    try {
      const startedAt = performance.now()
      const result = tracker.detect(video, startedAt)
      const detectMs = performance.now() - startedAt
      callbacks.onResult(result, {
        startedAt,
        detectMs,
        captureTime: metadata?.captureTime ?? null,
        presentedFrames: metadata?.presentedFrames ?? null,
      })
    } catch (error) {
      stopped = true
      callbacks.onError(error)
    }
  }

  const onVideoFrame = (_now: number, metadata: VideoFrameCallbackMetadata) => {
    if (stopped) return
    analyse(metadata)
    if (!stopped) frameRequest = video.requestVideoFrameCallback(onVideoFrame)
  }

  const onAnimationFrame = () => {
    if (stopped) return
    if (video.currentTime !== lastVideoTime) {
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
