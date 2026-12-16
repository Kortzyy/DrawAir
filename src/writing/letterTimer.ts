// Decides when a letter is finished: once the pen has stayed up for the
// letter pause (writingConfig.letterPauseMs, chosen in Settings) after the last line. A new line started before
// then belongs to the same letter, so letters like A, E or 4 can take several
// lines.

export type LetterTimerState =
  | { phase: 'idle' }
  /** Lines are waiting; `progress` runs from 0 to 1 while the pen stays up. */
  | { phase: 'waiting'; progress: number }
  /** The pause is over: read the letter now. Reported once. */
  | { phase: 'read' }

export class LetterTimer {
  private pauseMs: number
  private since: number | null = null

  constructor(pauseMs: number) {
    this.pauseMs = pauseMs
  }

  /**
   * @param penDown whether a line is being drawn right now
   * @param lines how many finished lines are waiting to be read
   */
  /** Changes the pause, as when a setting changes. */
  setPauseMs(pauseMs: number): void {
    this.pauseMs = pauseMs
  }

  update(now: number, penDown: boolean, lines: number): LetterTimerState {
    if (penDown || lines === 0) {
      this.since = null
      return { phase: 'idle' }
    }
    this.since ??= now
    const progress = (now - this.since) / this.pauseMs
    if (progress < 1) return { phase: 'waiting', progress: Math.max(0, progress) }
    this.since = null
    return { phase: 'read' }
  }

  reset(): void {
    this.since = null
  }
}
