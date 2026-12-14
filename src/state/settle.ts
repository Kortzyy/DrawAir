// Holds back a changing value until it has stayed the same for a while.
// The status bar uses it so the hand count does not flicker when a single
// frame misses a hand.

export class Settled<T> {
  private readonly holdMs: number
  private current: T
  private pending: T
  private pendingSince = 0

  constructor(initial: T, holdMs: number) {
    this.current = initial
    this.pending = initial
    this.holdMs = holdMs
  }

  /** Feeds the latest value and returns the settled one. */
  update(value: T, now: number): T {
    if (value === this.current) {
      this.pending = value
      return this.current
    }
    if (value !== this.pending) {
      this.pending = value
      this.pendingSince = now
    }
    if (now - this.pendingSince >= this.holdMs) this.current = value
    return this.current
  }

  get value(): T {
    return this.current
  }

  /** True while a different value is waiting to take over. */
  get changing(): boolean {
    return this.pending !== this.current
  }

  reset(value: T): void {
    this.current = value
    this.pending = value
  }
}
