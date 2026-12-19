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
  // Hand detection sensitivity, chosen in Settings. MediaPipe ignores a hand
  // whose detection, presence or tracking score is below this confidence.
  // Medium is MediaPipe's own default. High finds hands in dim light or
  // farther away, but can also mistake other things for a hand.
  confidence: {
    low: 0.7,
    medium: 0.5,
    high: 0.3,
  },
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
  // How long "Measure" in the performance panel records (docs/performance.md).
  measureMs: 30_000,
} as const

export const overlayConfig = {
  // Sharper lines on high-density screens, capped to keep drawing cheap.
  maxPixelRatio: 2,
  // The hand count shown in the status bar changes only after the new count
  // has held this long, so a single missed frame does not make it flicker.
  statusSettleMs: 300,
  // The gesture guide shows by itself once no hand has been in view this
  // long, so it does not pop up each time the hand leaves for a moment.
  guideDelayMs: 1500,
} as const

// Smoothing of the fingertip with the One Euro filter (see docs/gestures.md),
// in three strengths chosen in Settings. Positions are measured in camera-frame
// heights, so 1 means the full height of the picture and the numbers do not
// depend on the camera's resolution.
//  - minCutoffHz: how firmly a slow or still fingertip is steadied, in hertz.
//    Lower is steadier, but slow movements trail a little more.
//  - beta: how quickly the smoothing lets go as the fingertip speeds up.
//    Higher means less lag on fast strokes, but more jitter.
//  - speedCutoffHz: smoothing of the speed estimate itself, in hertz.
export const smoothingConfig = {
  low: { minCutoffHz: 2.4, beta: 10, speedCutoffHz: 1 },
  medium: { minCutoffHz: 1.2, beta: 6, speedCutoffHz: 1 },
  high: { minCutoffHz: 0.6, beta: 3, speedCutoffHz: 1 },
} as const

// How a hand pose is read (see docs/gestures.md).
export const gestureConfig = {
  // A finger counts as raised when its middle joint bends less than this…
  raisedMaxBendDeg: 45,
  // …and its tip is farther from the wrist than its middle joint by at least
  // this share of the palm's length (wrist to the base of the middle finger).
  raisedMinExtension: 0.1,
  // In a fist the thumb rests against the index or middle finger: its tip is
  // closer than this share of the palm's length. A thumbs-up is not a fist.
  fistThumbMaxGap: 0.55,
  // A new pose takes over only after it has held this long, so a one-frame
  // flicker can neither start nor stop a line.
  holdMs: 100,
  // The line being drawn ends when the drawing hand has been out of view this long.
  lostHandMs: 250,
  // A hand that moves farther than this between frames (in frame widths) is
  // treated as a different hand.
  maxHandJump: 0.2,
} as const

// Pressing buttons by hovering over them with two fingers.
export const dwellConfig = {
  // Hold the pointer on a button this long to press it. Chosen in Settings.
  pressMs: {
    short: 400,
    medium: 600,
    long: 900,
  },
  // A pointer this close to a button (in screen pixels) still counts as on it.
  hitSlopPx: 12,
} as const

// The closed-fist command in Draw mode. Settings choose what it does.
export const commandConfig = {
  // Hold a fist this long for its command. A ring fills meanwhile. Clearing
  // asks for the longest hold, as it removes the most.
  fistHoldMs: {
    clear: 1200,
    undo: 700,
    save: 900,
  },
  // How long messages such as "Canvas cleared", with an Undo button, stay up.
  toastMs: 6000,
} as const

// Ink, sizes and history.
export const inkConfig = {
  colors: [
    { name: 'Cyan', value: '#22D3EE' },
    { name: 'Violet', value: '#A78BFA' },
    { name: 'Pink', value: '#F472B6' },
    { name: 'Red', value: '#F87171' },
    { name: 'Amber', value: '#FBBF24' },
    { name: 'Green', value: '#34D399' },
    { name: 'White', value: '#FFFFFF' },
    { name: 'Black', value: '#0F172A' },
  ],
  defaultColor: '#22D3EE',
  // Line widths as a share of the drawing's height, so lines keep their look
  // when the window or camera resolution changes.
  sizes: [
    { id: 'S', name: 'Thin', share: 0.006 },
    { id: 'M', name: 'Medium', share: 0.012 },
    { id: 'L', name: 'Thick', share: 0.024 },
  ],
  defaultSize: 'M',
  // The eraser is this many times wider than the brush at the same size.
  eraserScale: 3,
  // Points closer together than this share of the drawing's height are skipped,
  // which keeps long strokes light without changing their shape.
  minPointGap: 0.0015,
  // Steps that can be undone. Older steps are forgotten, so memory use stays
  // flat in long sessions.
  maxUndo: 100,
} as const

// Air Writing mode: one letter or digit at a time, read by DrawAir's own model
// (see ml/README.md).
export const writingConfig = {
  // Once the pen has been lifted for this long, the letter is read and typed.
  // A new line started before then belongs to the same letter. Chosen in Settings.
  letterPauseMs: {
    short: 700,
    medium: 1000,
    long: 1400,
  },
  // Hold a fist this long to delete the last letter (or the letter being written).
  deleteHoldMs: 700,
  // Writing lines: their color, and their width as a share of the picture's
  // height. Thicker than the medium brush, so letters are easy to see.
  inkColor: '#22D3EE',
  lineShare: 0.016,
  // A letter smaller than this share of the picture's height is taken as a
  // stray touch and ignored.
  minLetterShare: 0.04,
  // How many guesses are offered for the last letter.
  guesses: 3,
  // How long short messages such as "Copied" stay up.
  noticeMs: 2500,
  // How the strokes are drawn for the model. They match the training data:
  // the letter's longer side fills 20 of the model's 28 pixels. The line
  // width read best in ml/check_line_width.py (see ml/README.md).
  modelFrame: 28,
  modelBox: 20,
  modelLineWidth: 3.6,
} as const

// Saving in this browser (IndexedDB). Nothing is uploaded.
export const storageConfig = {
  // The drawing and the typed text are saved this long after each change, so
  // reloading or closing the tab loses nothing.
  autosaveDelayMs: 400,
} as const

// PNG export. Lines are data, so they are redrawn sharply at the export size.
export const exportConfig = {
  // The longer side of an exported picture, in pixels.
  longSidePx: 1920,
  // Background colors, as in the app.
  dark: '#0A0E27',
  white: '#FFFFFF',
} as const

// The optional low-light boost, which brightens each camera frame before hand
// tracking: as a whole first, then where it is still dark, with OpenCV's CLAHE
// (contrast-limited adaptive histogram equalization). See lowlight/gain.ts.
export const lowLightConfig = {
  // Frames are boosted at this width, keeping their shape. MediaPipe looks for
  // hands in small pictures anyway, so a larger one would only cost time.
  width: 640,
  // The whole frame is brightened until its bright end (all but the brightest
  // 1% of pixels) reaches this level, out of 255.
  exposureTarget: 150,
  // No pixel is brightened more than this many times, so that the noise in a
  // dark corner is not blown up.
  maxGain: 8,
  // How far CLAHE may raise contrast in each tile. Higher brightens dark parts
  // more, and brings out more noise.
  clipLimit: 2,
  // CLAHE works on this many tiles across and down.
  tiles: 8,
  // OpenCV is a 13 MB download the first time. If it has not started by then,
  // the boost gives up and says so.
  loadTimeoutMs: 120_000,
  // A frame that has not come back by then is given up, so hand tracking
  // never waits on a stuck worker.
  frameTimeoutMs: 2_000,
} as const

// The hand tutorial.
export const tutorialConfig = {
  // How long a hand, or a pose, must be seen for its step to count.
  holdMs: 500,
  // A practice line counts once it is this long, as a share of the picture's height.
  minLineShare: 0.12,
  // How long "Done" shows before the next step.
  stepDoneMs: 900,
} as const
