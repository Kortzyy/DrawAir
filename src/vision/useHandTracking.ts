// Loads hand tracking, runs it on the live camera, draws the overlay and
// publishes the measured numbers for the on-screen counter.

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { metricsConfig, overlayConfig, trackingConfig } from '../config/drawair.config.ts'
import type { PenOverlay } from '../interaction/airController.ts'
import type { BoostState } from '../lowlight/boostState.ts'
import { type LowLightBooster, startLowLightBooster } from '../lowlight/lowLightBooster.ts'
import type { Size } from '../mapping/viewMapping.ts'
import { MeasurementRecorder } from '../metrics/measurement.ts'
import { buildReport, type MeasurementReport } from '../metrics/measurementReport.ts'
import { EMPTY_METRICS, type MetricsSnapshot, TrackingMeter } from '../metrics/trackingMeter.ts'
import { OverlayRenderer } from '../overlay/OverlayRenderer.ts'
import { useSettings } from '../state/settingsStore.ts'
import { Settled } from '../state/settle.ts'
import { webglRendererName } from './gpuInfo.ts'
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

/** "Measure" in the performance panel (docs/performance.md). */
export type MeasurementState =
  | { phase: 'idle' }
  | { phase: 'running'; progress: number; secondsLeft: number }
  | { phase: 'done'; report: MeasurementReport }
  /** Tracking stopped before the time was up, so there is no result. */
  | { phase: 'stopped' }

export interface HandTracking {
  tracker: TrackerState
  /** Hands in view, held steady for a moment so the status does not flicker. */
  handCount: number
  metrics: MetricsSnapshot
  /** The optional low-light boost. */
  boost: BoostState
  retry: () => void
  measurement: MeasurementState
  /** Starts a measurement of tracking, or starts it again. */
  startMeasurement: () => void
  /** Stops a measurement without a result, or puts a result away. */
  clearMeasurement: () => void
}

interface Options {
  videoRef: RefObject<HTMLVideoElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  /** Shows the boosted camera picture while the low-light boost is on. */
  boostCanvasRef: RefObject<HTMLCanvasElement | null>
  /** True while the camera is live. */
  active: boolean
  mirrored: boolean
  /** Settings: brighten dark frames with OpenCV before looking for hands. */
  lowLight: boolean
  /** Turns hands into drawing; runs before the overlay is drawn. */
  onFrame?: FrameHandler
}

/** What happened to one attempt at loading the tracker. */
interface Outcome {
  key: string
  instance: HandTracker | null
  state: Exclude<TrackerState, { phase: 'loading' }>
}

export function useHandTracking({
  videoRef,
  canvasRef,
  boostCanvasRef,
  active,
  mirrored,
  lowLight,
  onFrame,
}: Options): HandTracking {
  const [preference, setPreference] = useState<Delegate | 'auto'>('auto')
  const [attempt, setAttempt] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [handCount, setHandCount] = useState(0)
  const [metrics, setMetrics] = useState<MetricsSnapshot>(EMPTY_METRICS)
  // Each time the boost is switched on or off starts a new session, so a late
  // answer from an earlier one cannot change what is shown.
  const [boostSession, setBoostSession] = useState({ lowLight, id: 0 })
  if (boostSession.lowLight !== lowLight) setBoostSession({ lowLight, id: boostSession.id + 1 })
  const session = boostSession.id
  const [boostOutcome, setBoostOutcome] = useState<{ session: number; state: BoostState } | null>(null)
  const boost: BoostState = !lowLight
    ? { phase: 'off' }
    : boostOutcome?.session === session
      ? boostOutcome.state
      : { phase: 'loading' }
  // The running booster, read by the per-frame loop.
  const boosterRef = useRef<LowLightBooster | null>(null)
  // The measurement under way, fed by the per-frame loop.
  const recorderRef = useRef<MeasurementRecorder | null>(null)
  const [measurement, setMeasurement] = useState<MeasurementState>({ phase: 'idle' })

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

  // The sensitivity chosen in Settings, applied while tracking runs.
  const sensitivity = useSettings((s) => s.sensitivity)
  useEffect(() => {
    if (!instance) return
    instance.setConfidence(trackingConfig.confidence[sensitivity]).catch((error: unknown) => {
      console.warn('DrawAir: the hand detection sensitivity could not be changed.', error)
    })
  }, [instance, sensitivity])

  // The low-light boost loads OpenCV only once it is switched on, and stops
  // its worker when it is switched off. If it fails, tracking goes on with the
  // plain camera picture; switching it off and on again tries afresh.
  useEffect(() => {
    if (!lowLight) return
    const booster = startLowLightBooster()
    let current = true
    booster.ready.then(
      () => {
        if (!current) return
        boosterRef.current = booster
        setBoostOutcome({ session, state: { phase: 'on' } })
      },
      () => {
        // Reported through `stopped` below.
      },
    )
    void booster.stopped.then((error) => {
      if (boosterRef.current === booster) boosterRef.current = null
      if (!current) return
      console.warn('DrawAir: the low-light boost stopped.', error)
      setBoostOutcome({ session, state: { phase: 'error', message: describe(error) } })
    })
    return () => {
      current = false
      if (boosterRef.current === booster) boosterRef.current = null
      booster.close()
    }
  }, [lowLight, session])

  // Analyse every camera frame while the camera is live.
  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!active || !instance || !video || !canvas) return

    const renderer = new OverlayRenderer(canvas)
    const meter = new TrackingMeter()
    const settledCount = new Settled(0, overlayConfig.statusSettleMs)
    let shownCount = 0
    // The boosted picture is shown in place of the video while the boost is on.
    const boostCanvas = boostCanvasRef.current
    const boostContext = boostCanvas?.getContext('2d', { alpha: false }) ?? null

    const stop = startTrackingLoop(video, instance, {
      onResult(result, timing, boosted) {
        if (boosted && boostCanvas && boostContext) {
          if (boostCanvas.width !== boosted.width || boostCanvas.height !== boosted.height) {
            boostCanvas.width = boosted.width
            boostCanvas.height = boosted.height
          }
          boostContext.drawImage(boosted, 0, 0)
        }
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
        recorderRef.current?.record(timing, drawnAt, hands.length)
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
    }, () => boosterRef.current)
    const timer = window.setInterval(() => {
      const now = performance.now()
      setMetrics(meter.snapshot(now))
      const recorder = recorderRef.current
      if (!recorder) return
      if (!recorder.finished(now)) {
        const secondsLeft = Math.ceil((recorder.startedAt + recorder.durationMs - now) / 1000)
        setMeasurement({ phase: 'running', progress: recorder.progress(now), secondsLeft })
        return
      }
      recorderRef.current = null
      const report = buildReport(recorder.result(), {
        at: new Date(),
        userAgent: navigator.userAgent,
        renderer: webglRendererName(),
        engine: instance.delegate,
        camera: { width: video.videoWidth, height: video.videoHeight },
      })
      setMeasurement({ phase: 'done', report })
    }, metricsConfig.hudRefreshMs)

    return () => {
      stop()
      window.clearInterval(timer)
      renderer.dispose()
      setHandCount(0)
      setMetrics(EMPTY_METRICS)
      // A measurement needs tracking to run all the way through.
      if (recorderRef.current) {
        recorderRef.current = null
        setMeasurement({ phase: 'stopped' })
      }
    }
  }, [active, instance, preference, loadKey, videoRef, canvasRef, boostCanvasRef])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  const startMeasurement = useCallback(() => {
    const recorder = new MeasurementRecorder(performance.now())
    recorderRef.current = recorder
    setMeasurement({ phase: 'running', progress: 0, secondsLeft: Math.ceil(recorder.durationMs / 1000) })
  }, [])
  const clearMeasurement = useCallback(() => {
    recorderRef.current = null
    setMeasurement({ phase: 'idle' })
  }, [])

  return { tracker, handCount, metrics, boost, retry, measurement, startMeasurement, clearMeasurement }
}

function describe(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error) return error
  return 'Unknown error'
}
