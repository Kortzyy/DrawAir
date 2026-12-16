// Runs a function once things have been quiet for a moment, so a burst of
// changes (every stroke, every typed letter) causes a single save.

export interface Debounced {
  /** Asks for a run once `delayMs` has passed without another call. */
  (): void
  /** Runs now if a run is waiting. */
  flush(): void
  /** Drops a waiting run. */
  cancel(): void
}

export function debounce(run: () => void, delayMs: number): Debounced {
  let timer: ReturnType<typeof setTimeout> | null = null
  const debounced = (() => {
    if (timer !== null) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      run()
    }, delayMs)
  }) as Debounced
  debounced.flush = () => {
    if (timer === null) return
    clearTimeout(timer)
    timer = null
    run()
  }
  debounced.cancel = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }
  return debounced
}
