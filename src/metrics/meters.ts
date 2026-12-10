// Small measurement helpers for the on-screen performance numbers.
// They measure what actually happens in the browser; nothing is estimated.

/** Counts events (frames) and reports their rate per second over a time window. */
export class RateMeter {
  private readonly windowMs: number
  private times: number[] = []

  constructor(windowMs: number) {
    this.windowMs = windowMs
  }

  tick(now: number): void {
    this.times.push(now)
    this.prune(now)
  }

  /** Events per second, or null until there are two events in the window. */
  rate(now: number): number | null {
    this.prune(now)
    const n = this.times.length
    if (n < 2) return null
    const span = this.times[n - 1] - this.times[0]
    return span > 0 ? ((n - 1) * 1000) / span : null
  }

  reset(): void {
    this.times = []
  }

  private prune(now: number): void {
    const cutoff = now - this.windowMs
    let drop = 0
    while (drop < this.times.length && this.times[drop] < cutoff) drop++
    if (drop > 0) this.times = this.times.slice(drop)
  }
}

/** Average of the last `size` values. */
export class RollingAverage {
  private readonly size: number
  private values: number[] = []
  private sum = 0

  constructor(size: number) {
    this.size = size
  }

  push(value: number): void {
    this.values.push(value)
    this.sum += value
    if (this.values.length > this.size) {
      this.sum -= this.values.shift() ?? 0
    }
  }

  get value(): number | null {
    return this.values.length === 0 ? null : this.sum / this.values.length
  }

  reset(): void {
    this.values = []
    this.sum = 0
  }
}

/**
 * Rate of a counter that the browser increments for us, such as the number of
 * video frames presented so far. Missed callbacks do not hide missed frames,
 * because the counter keeps counting.
 */
export class CounterRate {
  private readonly windowMs: number
  private samples: Array<{ time: number; count: number }> = []

  constructor(windowMs: number) {
    this.windowMs = windowMs
  }

  push(now: number, count: number): void {
    const last = this.samples[this.samples.length - 1]
    // A counter that goes backwards was reset (for example, a new camera).
    if (last && count < last.count) this.samples = []
    this.samples.push({ time: now, count })
    this.prune(now)
  }

  /** Counts per second, or null until two samples in the window differ in time. */
  rate(now: number): number | null {
    this.prune(now)
    const n = this.samples.length
    if (n < 2) return null
    const first = this.samples[0]
    const last = this.samples[n - 1]
    const span = last.time - first.time
    return span > 0 ? ((last.count - first.count) * 1000) / span : null
  }

  reset(): void {
    this.samples = []
  }

  private prune(now: number): void {
    const cutoff = now - this.windowMs
    let drop = 0
    while (drop < this.samples.length && this.samples[drop].time < cutoff) drop++
    if (drop > 0) this.samples = this.samples.slice(drop)
  }
}
