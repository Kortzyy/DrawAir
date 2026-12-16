// The One Euro filter (Casiez, Roussel and Vogel, CHI 2012) for a 2D point.
//
// It is a low-pass filter whose cutoff frequency rises with speed: a slow or
// still fingertip is smoothed strongly, which removes jitter, and a fast one is
// smoothed lightly, which avoids lag. This version uses the speed of the point
// as a whole rather than each axis on its own, so a stroke is smoothed the same
// way in every direction.

export interface OneEuroOptions {
  /** Cutoff for a still point, in hertz. Lower is steadier but lags more. */
  minCutoffHz: number
  /** How much the cutoff rises per unit of speed. Higher means less lag when fast. */
  beta: number
  /** Cutoff used to smooth the speed estimate, in hertz. */
  speedCutoffHz: number
}

export interface Vec2 {
  x: number
  y: number
}

/** Share of the new sample to keep, for a cutoff and a time step. */
export function smoothingFactor(cutoffHz: number, dtSeconds: number): number {
  const tau = 1 / (2 * Math.PI * cutoffHz)
  return 1 / (1 + tau / dtSeconds)
}

export class OneEuroFilter2D {
  private options: OneEuroOptions
  private last: Vec2 | null = null
  private lastTimeMs = 0
  private vx = 0
  private vy = 0

  constructor(options: OneEuroOptions) {
    this.options = options
  }

  /** Feeds a new sample and returns the smoothed point. Times are in milliseconds. */
  filter(point: Vec2, timeMs: number): Vec2 {
    const last = this.last
    if (!last) {
      this.last = { x: point.x, y: point.y }
      this.lastTimeMs = timeMs
      return { ...this.last }
    }
    const dt = (timeMs - this.lastTimeMs) / 1000
    // A repeated or older timestamp carries no new information.
    if (dt <= 0) return { ...last }

    const speedAlpha = smoothingFactor(this.options.speedCutoffHz, dt)
    this.vx += speedAlpha * ((point.x - last.x) / dt - this.vx)
    this.vy += speedAlpha * ((point.y - last.y) / dt - this.vy)

    const cutoff = this.options.minCutoffHz + this.options.beta * Math.hypot(this.vx, this.vy)
    const alpha = smoothingFactor(cutoff, dt)
    this.last = {
      x: last.x + alpha * (point.x - last.x),
      y: last.y + alpha * (point.y - last.y),
    }
    this.lastTimeMs = timeMs
    return { ...this.last }
  }

  /** Changes the smoothing from the next sample on, as when a setting changes. */
  setOptions(options: OneEuroOptions): void {
    this.options = options
  }

  /** Forgets the past, so the next sample is passed through as it is. */
  reset(): void {
    this.last = null
    this.vx = 0
    this.vy = 0
  }
}
