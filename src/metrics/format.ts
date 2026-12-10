// How the measured numbers are written on screen.

const DASH = '–'

export function formatFps(fps: number | null): string {
  return fps === null ? DASH : `${Math.round(fps)} fps`
}

export function formatMs(ms: number | null): string {
  if (ms === null) return DASH
  return ms < 10 ? `${ms.toFixed(1)} ms` : `${Math.round(ms)} ms`
}
