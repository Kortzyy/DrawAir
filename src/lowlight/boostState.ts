/** Where the optional low-light boost is: switched off, loading OpenCV, running, or failed. */
export type BoostState =
  | { phase: 'off' }
  | { phase: 'loading' }
  | { phase: 'on' }
  | { phase: 'error'; message: string }
