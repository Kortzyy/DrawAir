// A one-time timer that can be held, as a message's is while it is being
// used: time spent held does not count.

export class PausableTimer {
  private readonly callback: () => void
  private readonly minAfterPauseMs: number
  private remaining: number
  private startedAt = 0
  private handle: ReturnType<typeof setTimeout> | null = null
  private paused = false
  private done = false

  /**
   * @param callback Runs once, when the time is up.
   * @param ms The time it runs for, not counting holds.
   * @param minAfterPauseMs After a hold, it still runs at least this long, so
   *   a message is not gone the moment a hand or the mouse leaves it.
   */
  constructor(callback: () => void, ms: number, minAfterPauseMs = 0) {
    this.callback = callback
    this.remaining = ms
    this.minAfterPauseMs = minAfterPauseMs
  }

  /** Starts it, or lets it run on after a pause. */
  resume(): void {
    if (this.done || this.handle !== null) return
    if (this.paused) this.remaining = Math.max(this.remaining, this.minAfterPauseMs)
    this.paused = false
    this.startedAt = Date.now()
    this.handle = setTimeout(() => {
      this.handle = null
      this.done = true
      this.callback()
    }, this.remaining)
  }

  /** Holds it. The time left is kept for `resume`. */
  pause(): void {
    if (this.done) return
    this.paused = true
    if (this.handle === null) return
    clearTimeout(this.handle)
    this.handle = null
    this.remaining = Math.max(0, this.remaining - (Date.now() - this.startedAt))
  }

  /** Stops it for good; the callback never runs. */
  cancel(): void {
    if (this.handle !== null) clearTimeout(this.handle)
    this.handle = null
    this.done = true
  }
}
