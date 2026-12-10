// Every tunable number in DrawAir lives here, so behaviour can be adjusted
// in one place.

export const cameraConfig = {
  // 1280x720 gives a sharp preview; MediaPipe scales frames down internally.
  idealWidth: 1280,
  idealHeight: 720,
  idealFrameRate: 30,
} as const

export const trackingConfig = {
  // Both hands are tracked.
  numHands: 2,
  // MediaPipe's defaults. Settings will expose these as "sensitivity" later.
  minHandDetectionConfidence: 0.5,
  minHandPresenceConfidence: 0.5,
  minTrackingConfidence: 0.5,
} as const

export const metricsConfig = {
  // Frames per second are counted over this window.
  rateWindowMs: 1000,
  // Detection time and latency are averaged over this many frames.
  averageOverFrames: 30,
  // How often the on-screen numbers refresh.
  hudRefreshMs: 500,
  // Latency readings outside this range come from a clock the browser did not
  // sync with ours, so they are ignored instead of shown.
  maxPlausibleLatencyMs: 2000,
} as const

export const overlayConfig = {
  // Sharper lines on high-density screens, capped to keep drawing cheap.
  maxPixelRatio: 2,
  // The hand count shown in the status bar changes only after the new count
  // has held this long, so a single missed frame does not make it flicker.
  statusSettleMs: 300,
} as const
