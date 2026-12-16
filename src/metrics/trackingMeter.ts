// Collects the per-frame timings of the tracking loop and turns them into the
// numbers shown on screen. Every number is measured in this browser session.

import { metricsConfig } from '../config/drawair.config.ts'
import type { FrameTiming } from '../vision/trackingLoop.ts'
import { CounterRate, RateMeter, RollingAverage } from './meters.ts'

export interface MetricsSnapshot {
  /** Frames analysed per second. */
  trackingFps: number | null
  /** Frames the camera delivered to the page per second. */
  cameraFps: number | null
  /** Average time MediaPipe took per frame, in milliseconds. */
  detectMs: number | null
  /** Average time the low-light boost took per frame, in milliseconds; null while it is off. */
  boostMs: number | null
  /** Average time from camera capture to the overlay being drawn, in milliseconds. */
  latencyMs: number | null
}

export const EMPTY_METRICS: MetricsSnapshot = {
  trackingFps: null,
  cameraFps: null,
  detectMs: null,
  boostMs: null,
  latencyMs: null,
}

export class TrackingMeter {
  private readonly tracking = new RateMeter(metricsConfig.rateWindowMs)
  private readonly camera = new CounterRate(metricsConfig.rateWindowMs)
  private readonly detect = new RollingAverage(metricsConfig.averageOverFrames)
  private readonly boost = new RollingAverage(metricsConfig.averageOverFrames)
  private readonly latency = new RollingAverage(metricsConfig.averageOverFrames)

  /** Records one analysed frame. `drawnAt` is performance.now() after the overlay was drawn. */
  record(timing: FrameTiming, drawnAt: number): void {
    this.tracking.tick(drawnAt)
    if (timing.presentedFrames !== null) this.camera.push(drawnAt, timing.presentedFrames)
    this.detect.push(timing.detectMs)
    // A frame without the boost means it is off now: its old times go too.
    if (timing.boostMs === null) this.boost.reset()
    else this.boost.push(timing.boostMs)
    if (timing.captureTime !== null && timing.captureTime > 0) {
      const latency = drawnAt - timing.captureTime
      if (latency >= 0 && latency <= metricsConfig.maxPlausibleLatencyMs) this.latency.push(latency)
    }
  }

  snapshot(now: number): MetricsSnapshot {
    return {
      trackingFps: this.tracking.rate(now),
      cameraFps: this.camera.rate(now),
      detectMs: this.detect.value,
      boostMs: this.boost.value,
      latencyMs: this.latency.value,
    }
  }

  reset(): void {
    this.tracking.reset()
    this.camera.reset()
    this.detect.reset()
    this.boost.reset()
    this.latency.reset()
  }
}
