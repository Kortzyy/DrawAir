// A timed measurement of hand tracking, started from the performance panel.
//
// The live numbers change twice a second and are hard to write down. This
// keeps every analysed frame's timings for a set time (30 seconds) and then
// sums them up the way docs/performance.md reports them: the average frame
// rate and the slowest second, and the middle and 95th-percentile times.
// Like the live numbers, everything is measured in this browser.

import { metricsConfig } from '../config/drawair.config.ts'
import type { FrameTiming } from '../vision/trackingLoop.ts'

/** The middle of a set of times, and the time 95% of them stay under. */
export interface Spread {
  median: number
  p95: number
}

export interface MeasurementResult {
  /** How long the measurement ran, in milliseconds. */
  durationMs: number
  /** Frames analysed for hands. */
  frames: number
  /** Frames analysed per second, over the whole measurement. */
  trackingFps: number
  /** Frames analysed in the slowest whole second, or null if it ran less than a second. */
  slowestSecond: number | null
  /** Frames the camera delivered per second, or null if the browser does not count them. */
  cameraFps: number | null
  /** Time MediaPipe took per frame, in milliseconds. */
  detectMs: Spread | null
  /** Time the low-light boost took per frame, or null when it was off. */
  boostMs: Spread | null
  /** Time from camera capture to the skeleton being drawn, or null if the browser does not say when frames were captured. */
  latencyMs: Spread | null
  /** Share of analysed frames with a hand in view, from 0 to 1. */
  handShare: number | null
}

/**
 * The value below which a share `p` of the values falls, interpolating between
 * the two nearest values (the usual definition, as in spreadsheets).
 */
export function quantile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return Number.NaN
  const h = (sorted.length - 1) * Math.min(1, Math.max(0, p))
  const lo = Math.floor(h)
  const hi = Math.min(sorted.length - 1, lo + 1)
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo])
}

export function spreadOf(values: readonly number[]): Spread | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  return { median: quantile(sorted, 0.5), p95: quantile(sorted, 0.95) }
}

export class MeasurementRecorder {
  readonly startedAt: number
  readonly durationMs: number
  private readonly frameTimes: number[] = []
  private readonly detect: number[] = []
  private readonly boost: number[] = []
  private readonly latency: number[] = []
  private withHands = 0
  // The browser's count of frames shown, at the first and last frame.
  private firstCount: { time: number; count: number } | null = null
  private lastCount: { time: number; count: number } | null = null

  constructor(startedAt: number, durationMs: number = metricsConfig.measureMs) {
    this.startedAt = startedAt
    this.durationMs = durationMs
  }

  /** Records one analysed frame, as TrackingMeter.record does, with the number of hands found in it. */
  record(timing: FrameTiming, drawnAt: number, hands: number): void {
    if (drawnAt < this.startedAt || drawnAt >= this.startedAt + this.durationMs) return
    this.frameTimes.push(drawnAt)
    this.detect.push(timing.detectMs)
    if (timing.boostMs !== null) this.boost.push(timing.boostMs)
    if (hands > 0) this.withHands++
    if (timing.captureTime !== null && timing.captureTime > 0) {
      const latency = drawnAt - timing.captureTime
      if (latency >= 0 && latency <= metricsConfig.maxPlausibleLatencyMs) this.latency.push(latency)
    }
    if (timing.presentedFrames !== null) {
      const sample = { time: drawnAt, count: timing.presentedFrames }
      // A count that goes backwards was reset, as by a new camera: start counting again.
      if (!this.firstCount || (this.lastCount && sample.count < this.lastCount.count)) this.firstCount = sample
      this.lastCount = sample
    }
  }

  /** How much of the measurement is done, from 0 to 1. */
  progress(now: number): number {
    return Math.min(1, Math.max(0, (now - this.startedAt) / this.durationMs))
  }

  finished(now: number): boolean {
    return now >= this.startedAt + this.durationMs
  }

  result(): MeasurementResult {
    const frames = this.frameTimes.length
    const seconds = Math.floor(this.durationMs / 1000)
    let slowestSecond: number | null = null
    if (seconds > 0) {
      const perSecond = new Array<number>(seconds).fill(0)
      for (const t of this.frameTimes) {
        const second = Math.floor((t - this.startedAt) / 1000)
        if (second < seconds) perSecond[second]++
      }
      slowestSecond = Math.min(...perSecond)
    }
    const first = this.firstCount
    const last = this.lastCount
    const countSpan = first && last ? last.time - first.time : 0
    return {
      durationMs: this.durationMs,
      frames,
      trackingFps: (frames * 1000) / this.durationMs,
      slowestSecond,
      cameraFps: first && last && countSpan > 0 ? ((last.count - first.count) * 1000) / countSpan : null,
      detectMs: spreadOf(this.detect),
      boostMs: spreadOf(this.boost),
      latencyMs: spreadOf(this.latency),
      handShare: frames > 0 ? this.withHands / frames : null,
    }
  }
}
