// Loads hand tracking, runs it on the live camera, draws the overlay and
// publishes the measured numbers for the on-screen counter.

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { metricsConfig, overlayConfig } from '../config/drawair.config.ts'
import type { PenOverlay } from '../interaction/airController.ts'
import type { Size } from '../mapping/viewMapping.ts'
import { EMPTY_METRICS, type MetricsSnapshot, TrackingMeter } from '../metrics/trackingMeter.ts'
import { OverlayRenderer } from '../overlay/OverlayRenderer.ts'
import { Settled } from '../state/settle.ts'
import { type Delegate, type HandTracker, loadHandTracker } from './handTracker.ts'
import { type TrackedHand, toTrackedHands } from './hands.ts'
import { startTrackingLoop } from './trackingLoop.ts'

export interface FrameContext {
  /** performance.now() when the frame was analysed. */
  now: number
  /** Camera frame size in pixels. */
  video: Size
  /** Stage size in CSS pixels. */
  view: Size
  mirrored: boolean
}

/** Called with every frame's hands; returns the pen for the overlay to draw. */
export type FrameHandler = (hands: readonly TrackedHand[], frame: FrameContext) => PenOverlay | null

export type TrackerState =
  | { phase: 'loading' }
  | { phase: 'ready'; delegate: Delegate; cpuReason: string | null }
  | { phase: 'error'; message: string }

export interface HandTracking {
  tracker: TrackerState
  /** Hands in view, held steady for a moment so the status does not flicker. */
  handCount: number
  metrics: MetricsSnapshot
  retry: () => void
}

interface Options {
  videoRef: RefObject<HTMLVideoElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  /** True while the camera is live. */
  active: boolean
  mirrored: boolean
  /** Turns hands into drawing; runs before the overlay is drawn. */
  onFrame?: FrameHandler
}

/** What happened to one attempt at loading the tracker. */
interface Outcome {
  key: string
  instance: HandTracker | null
  state: Exclude<TrackerState, { phase: 'loading' }>
}

export function useHandTracking({ videoRef, canvasRef, active, mirrored, onFrame }: Options): HandTracking {
  const [preference, setPreference] = useState<Delegate | 'auto'>('auto')
  const [attempt, setAttempt] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [handCount, setHandCount] = useState(0)
  const [metrics, setMetrics] = useState<MetricsSnapshot>(EMPTY_METRICS)

  // Each load (first try, retry, CPU fallback) has its own key, so an outdated
  // result can never replace the current one.
  const loadKey = `${preference}#${attempt}`
  const current = outcome?.key === loadKey ? outcome : null
  const tracker: TrackerState = current ? current.state : { phase: 'loading' }
  const instance = current?.instance ?? null

  // Read by the per-frame loop without restarting it.
  const mirroredRef = useRef(mirrored)
  const onFrameRef = useRef(onFrame)
  useEffect(() => {
    mirroredRef.current = mirrored
    onFrameRef.current = onFrame
  }, [mirrored, onFrame])

  // Load the model and runtime. They are fetched once and kept for the visit.
  useEffect(() => {
    let cancelled = false
    loadHandTracker(preference).then(
      (loaded) => {
        if (cancelled) return
        const cpuReason =
          loaded.cpuReason ??
          (preference === 'CPU' ? 'The graphics card failed during tracking, so the processor is used.' : null)
        setOutcome({ key: loadKey, instance: loaded, state: { phase: 'ready', delegate: loaded.delegate, cpuReason } })
      },
      (error: unknown) => {
        if (!cancelled) setOutcome({ key: loadKey, instance: null, state: { phase: 'error', message: describe(error) } })
      },
    )
    return () => {
      cancelled = true
    }
  }, [preference, loadKey])

  // Analyse every camera frame while the camera is live.
  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!active || !instance || !video || !canvas) return

    const renderer = new OverlayRenderer(canvas)
    const meter = new TrackingMeter()
    const settledCount = new Settled(0, overlayConfig.statusSettleMs)
    let shownCount = 0

    const stop = startTrackingLoop(video, instance, {
      onResult(result, timing) {
        const hands = toTrackedHands(result)
        const source = { width: video.videoWidth, height: video.videoHeight }
        const mirrored = mirroredRef.current
        const handler = onFrameRef.current
        const pen = handler
          ? handler(hands, { now: timing.startedAt, video: source, view: renderer.viewSize, mirrored })
          : undefined
        renderer.render(hands, source, mirrored, pen)
        const drawnAt = performance.now()
        meter.record(timing, drawnAt)
        const count = settledCount.update(hands.length, drawnAt)
        if (count !== shownCount) {
          shownCount = count
          setHandCount(count)
        }
      },
      onError(error) {
        renderer.clear()
        // A tracker that threw is not reused: retrying builds a fresh one.
        try {
          instance.close()
        } catch {
          // Already broken; nothing more to release.
        }
        if (instance.delegate === 'GPU' && preference === 'auto') {
          // Some graphics drivers fail only once frames arrive: switch to the CPU.
          console.warn('DrawAir: GPU hand tracking failed, switching to the CPU.', error)
          setPreference('CPU')
        } else {
          setOutcome({ key: loadKey, instance: null, state: { phase: 'error', message: describe(error) } })
        }
      },
    })
    const timer = window.setInterval(() => setMetrics(meter.snapshot(performance.now())), metricsConfig.hudRefreshMs)

    return () => {
      stop()
      window.clearInterval(timer)
      renderer.dispose()
      setHandCount(0)
      setMetrics(EMPTY_METRICS)
    }
  }, [active, instance, preference, loadKey, videoRef, canvasRef])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  return { tracker, handCount, metrics, retry }
}

function describe(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error) return error
  return 'Unknown error'
}
