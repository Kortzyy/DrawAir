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
  /** Average time from camera capture to the overlay being drawn, in milliseconds. */
  latencyMs: number | null
}

export const EMPTY_METRICS: MetricsSnapshot = {
  trackingFps: null,
  cameraFps: null,
  detectMs: null,
  latencyMs: null,
}

export class TrackingMeter {
  private readonly tracking = new RateMeter(metricsConfig.rateWindowMs)
  private readonly camera = new CounterRate(metricsConfig.rateWindowMs)
  private readonly detect = new RollingAverage(metricsConfig.averageOverFrames)
  private readonly latency = new RollingAverage(metricsConfig.averageOverFrames)

  /** Records one analysed frame. `drawnAt` is performance.now() after the overlay was drawn. */
  record(timing: FrameTiming, drawnAt: number): void {
    this.tracking.tick(drawnAt)
    if (timing.presentedFrames !== null) this.camera.push(drawnAt, timing.presentedFrames)
    this.detect.push(timing.detectMs)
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
      latencyMs: this.latency.value,
    }
  }

  reset(): void {
    this.tracking.reset()
    this.camera.reset()
    this.detect.reset()
    this.latency.reset()
  }
}
