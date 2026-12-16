// Pressing a button by holding the pointer on it.
//
// The pointer has to stay on the same button for the whole press time. After
// a press, that button cannot be pressed again until the pointer has left it,
// so holding still never repeats a press.

export interface DwellState<T> {
  /** What the pointer is on, or null. */
  target: T | null
  /** How far the press has filled, from 0 to 1. 0 again once pressed. */
  progress: number
  /** True on the one update where the press completes. */
  press: boolean
}

export class DwellTimer<T> {
  private pressMs: number
  private target: T | null = null
  private since = 0
  private pressed = false

  constructor(pressMs: number) {
    this.pressMs = pressMs
  }

  update(target: T | null, now: number): DwellState<T> {
    if (target !== this.target) {
      this.target = target
      this.since = now
      this.pressed = false
    }
    if (target === null || this.pressed) return { target, progress: 0, press: false }
    const progress = Math.min(1, (now - this.since) / this.pressMs)
    if (progress < 1) return { target, progress, press: false }
    this.pressed = true
    return { target, progress: 0, press: true }
  }

  reset(): void {
    this.target = null
    this.pressed = false
  }

  /** Changes how long a press takes, as when a setting changes. */
  setPressMs(pressMs: number): void {
    this.pressMs = pressMs
  }
}
