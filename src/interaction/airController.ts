// Turns the pen hand's movements into drawing, pointing and commands, once
// per camera frame. It knows nothing about React or the page: what it needs
// (settings, the drawing, hit-testing buttons) comes in through `deps`, so the
// whole flow is unit tested with recorded hand poses.
//
// Each frame:
//  1. pick the pen hand (penHand.ts) and read its pose (pose.ts),
//  2. smooth the index fingertip with the One Euro filter,
//  3. let the pose take over only after it has held for gestureConfig.holdMs,
//  4. act on the settled pose: draw a line, move the pointer and press
//     buttons, fill the fist ring, or pause.
//
// While a new pose is waiting to take over, fingertip points are held back.
// If the new pose wins, the points belonged to the change of hand shape and
// are dropped from the end of a line, or become the start of a new one. If it
// was a flicker, they are added to the line as usual. So lines start and end
// where the finger really was, without hooks.

import { dwellConfig, gestureConfig, inkConfig, smoothingConfig } from '../config/drawair.config.ts'
import type { InkDocument, InkPoint, InkTool, Stroke } from '../drawing/document.ts'
import { choosePenHand, type Point2, wristOf } from '../gestures/penHand.ts'
import { classifyPose, type Pose } from '../gestures/pose.ts'
import { coverTransform, mapPoint, type Point, type Size, unmapPoint } from '../mapping/viewMapping.ts'
import { OneEuroFilter2D, type OneEuroOptions } from '../smoothing/oneEuro.ts'
import { Settled } from '../state/settle.ts'
import type { HandSide } from '../vision/handedness.ts'
import type { TrackedHand } from '../vision/hands.ts'
import { Landmark } from '../vision/landmarks.ts'
import { DwellTimer } from './dwell.ts'

export type PenMode = 'none' | 'draw' | 'select' | 'pause' | 'command'

export type PenStatus =
  | { mode: 'none' }
  | { mode: 'draw'; tool: InkTool }
  | { mode: 'select' }
  | { mode: 'pause' }
  | { mode: 'command'; step: 'hold' | 'empty' | 'done' }

export interface PenSettings {
  penHand: HandSide
  tool: InkTool
  color: string
  /** Brush width as a share of the drawing's height. */
  sizeShare: number
  /** How long a fist is held before its command runs. */
  fistHoldMs: number
  /** How strongly the fingertip is smoothed. */
  smoothing: OneEuroOptions
  /** How long the pointer rests on a button to press it. */
  pressMs: number
}

export interface AirControllerDeps<T> {
  settings(): PenSettings
  /** The drawing new lines are added to. Its artboard, once set, is theirs too. */
  document(): InkDocument
  commitStroke(stroke: Stroke, artboard: Size): void
  /**
   * The held fist's command: clears the drawing, or in Air Writing deletes
   * the last character. Returns false if there was nothing to remove.
   */
  clear(): boolean
  /** Whether the fist's command has anything to remove. */
  canClear(): boolean
  /** The button under a point in view pixels, or null. */
  hitTest(x: number, y: number): T | null
  press(target: T): void
  /** The button under the pointer changed. */
  highlight(target: T | null): void
  /** The pen's mode changed. Called only on changes. */
  onStatus(status: PenStatus): void
}

export interface FrameInput {
  hands: readonly TrackedHand[]
  /** performance.now() of this frame. */
  now: number
  /** Camera frame size in pixels. */
  video: Size
  /** Stage size in CSS pixels. */
  view: Size
  mirrored: boolean
}

/** What the overlay draws for the pen this frame. */
export interface PenOverlay {
  /** Index of the pen hand in the frame's hands. */
  handIndex: number
  mode: PenMode
  /** Smoothed index fingertip, in view pixels. */
  tip: Point
  tool: InkTool
  color: string
  /** Half the line (or eraser) width, in view pixels. */
  inkRadius: number
  /** Select mode: how far the button press has filled, 0 to 1. */
  dwell: number
  /** Command mode: the ring around the fist. */
  fist: { center: Point; radius: number; progress: number } | null
}

export interface FrameOutput {
  pen: PenOverlay | null
  /** The line being drawn, in artboard pixels, or null. */
  activeStroke: Stroke | null
  /** The artboard the active line belongs to. */
  artboard: Size | null
}

type SettledPose = Pose | 'none'

interface ActiveStroke {
  stroke: Stroke & { points: InkPoint[] }
  artboard: Size
}

/** Fingertip points kept while a new pose is waiting; about a second at 30 fps. */
const MAX_PENDING = 30

export class AirController<T> {
  private readonly deps: AirControllerDeps<T>
  private readonly pose = new Settled<SettledPose>('none', gestureConfig.holdMs)
  private readonly filter = new OneEuroFilter2D(smoothingConfig.medium)
  private readonly dwell = new DwellTimer<T>(dwellConfig.pressMs.medium)
  private penWrist: Point2 | null = null
  private lostSince: number | null = null
  private pending: InkPoint[] = []
  private active: ActiveStroke | null = null
  private highlighted: T | null = null
  private fistSince: number | null = null
  private fistDone = false
  private status: PenStatus = { mode: 'none' }

  constructor(deps: AirControllerDeps<T>) {
    this.deps = deps
  }

  update(frame: FrameInput): FrameOutput {
    const settings = this.deps.settings()
    this.filter.setOptions(settings.smoothing)
    this.dwell.setPressMs(settings.pressMs)
    const choice = choosePenHand(
      frame.hands,
      settings.penHand,
      this.penWrist,
      this.isBusy(),
      gestureConfig.maxHandJump,
    )

    if (choice.index < 0) {
      // Keep everything for a moment: MediaPipe sometimes misses a frame or two.
      if (this.penWrist) {
        this.lostSince ??= frame.now
        if (frame.now - this.lostSince >= gestureConfig.lostHandMs) this.release()
      }
      return this.output(null)
    }
    // Another hand took the pen: finish whatever the previous one was doing.
    if (choice.changed && this.penWrist) this.release()
    this.lostSince = null

    const hand = frame.hands[choice.index]
    this.penWrist = wristOf(hand)
    const tip = this.smoothTip(hand, frame)
    const point = this.toArtboard(tip, frame)

    const before = this.pose.value
    const stable = this.pose.update(classifyPose(hand.world), frame.now)
    if (stable !== before) {
      this.leave(before)
      this.enter(stable, frame.now, settings, frame.video)
    }
    if (this.pose.changing) {
      this.pending.push(point)
      if (this.pending.length > MAX_PENDING) this.pending.shift()
    } else {
      if (this.active) for (const p of [...this.pending, point]) this.append(p)
      this.pending = []
    }

    let dwell = 0
    let fist: PenOverlay['fist'] = null
    if (stable === 'select') {
      dwell = this.point(tip, frame.now)
    } else if (stable === 'fist') {
      fist = this.holdFist(hand, frame, settings.fistHoldMs)
    }
    this.setStatus(this.statusOf(stable, settings))

    const doc = this.deps.document()
    const artboard = this.active?.artboard ?? doc.artboard ?? frame.video
    const width = this.active?.stroke.width ?? strokeWidth(settings, artboard)
    return this.output({
      handIndex: choice.index,
      mode: modeOf(stable),
      tip,
      tool: this.active?.stroke.tool ?? settings.tool,
      color: this.active?.stroke.color ?? settings.color,
      inkRadius: (width * artboardScale(artboard, frame.view)) / 2,
      dwell,
      fist,
    })
  }

  /** Ends the current line and every action, as when the hand leaves. */
  release(): void {
    this.finishStroke()
    this.leave(this.pose.value)
    this.pose.reset('none')
    this.filter.reset()
    this.pending = []
    this.penWrist = null
    this.lostSince = null
    this.setStatus({ mode: 'none' })
  }

  /** Like release(), but a line in progress is dropped instead of kept. */
  cancel(): void {
    this.active = null
    this.release()
  }

  private isBusy(): boolean {
    const stable = this.pose.value
    return (
      this.active !== null ||
      (stable === 'select' && this.highlighted !== null) ||
      (stable === 'fist' && this.fistSince !== null && !this.fistDone)
    )
  }

  private smoothTip(hand: TrackedHand, frame: FrameInput): Point {
    // Smooth in frame heights, so both axes use the same unit.
    const aspect = frame.video.height > 0 ? frame.video.width / frame.video.height : 1
    const raw = hand.landmarks[Landmark.INDEX_TIP]
    const smooth = this.filter.filter({ x: raw.x * aspect, y: raw.y }, frame.now)
    return mapPoint(coverTransform(frame.video, frame.view, frame.mirrored), smooth.x / aspect, smooth.y)
  }

  /** A view point in the artboard's pixels. */
  private toArtboard(tip: Point, frame: FrameInput): InkPoint {
    const artboard = this.active?.artboard ?? this.deps.document().artboard ?? frame.video
    const n = unmapPoint(coverTransform(artboard, frame.view, false), tip.x, tip.y)
    return { x: n.x * artboard.width, y: n.y * artboard.height }
  }

  private leave(pose: SettledPose): void {
    if (pose === 'draw') this.finishStroke()
    if (pose === 'select') {
      this.dwell.reset()
      this.setHighlight(null)
    }
    if (pose === 'fist') {
      this.fistSince = null
      this.fistDone = false
    }
  }

  private enter(pose: SettledPose, now: number, settings: PenSettings, video: Size): void {
    if (pose === 'draw') {
      const artboard = this.deps.document().artboard ?? video
      this.active = {
        artboard,
        stroke: {
          tool: settings.tool,
          color: settings.color,
          width: strokeWidth(settings, artboard),
          points: [],
        },
      }
      // The held-back points are where the finger was as it took the drawing pose.
      for (const p of this.pending) this.append(p)
      this.pending = []
    }
    if (pose === 'select') this.dwell.reset()
    if (pose === 'fist') {
      this.fistSince = now
      this.fistDone = false
    }
  }

  private append(p: InkPoint): void {
    if (!this.active) return
    const points = this.active.stroke.points
    const last = points.at(-1)
    const gap = inkConfig.minPointGap * this.active.artboard.height
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < gap) return
    points.push(p)
  }

  private finishStroke(): void {
    const active = this.active
    this.active = null
    if (active && active.stroke.points.length > 0) {
      this.deps.commitStroke({ ...active.stroke, points: [...active.stroke.points] }, active.artboard)
    }
  }

  /** Moves the pointer and presses the button under it once it has dwelt. Returns the fill. */
  private point(tip: Point, now: number): number {
    const target = this.deps.hitTest(tip.x, tip.y)
    this.setHighlight(target)
    const state = this.dwell.update(target, now)
    if (state.press && state.target !== null) this.deps.press(state.target)
    return state.progress
  }

  private setHighlight(target: T | null): void {
    if (target === this.highlighted) return
    this.highlighted = target
    this.deps.highlight(target)
  }

  /** Fills the ring while a fist is held, and clears when it is full. Returns the ring, if one shows. */
  private holdFist(hand: TrackedHand, frame: FrameInput, holdMs: number): PenOverlay['fist'] {
    if (this.fistDone || this.fistSince === null) return null
    if (!this.deps.canClear()) {
      // Nothing to clear: no ring, and the hold starts over if something appears.
      this.fistSince = frame.now
      return null
    }
    const progress = Math.min(1, (frame.now - this.fistSince) / holdMs)
    if (progress >= 1) {
      this.fistDone = true
      this.deps.clear()
      return null
    }
    const t = coverTransform(frame.video, frame.view, frame.mirrored)
    const palm = [Landmark.WRIST, Landmark.INDEX_MCP, Landmark.MIDDLE_MCP, Landmark.RING_MCP, Landmark.PINKY_MCP]
    const points = palm.map((i) => mapPoint(t, hand.landmarks[i].x, hand.landmarks[i].y))
    const center = {
      x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
      y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
    }
    const radius = Math.max(28, Math.hypot(points[0].x - points[2].x, points[0].y - points[2].y))
    return { center, radius, progress }
  }

  private statusOf(stable: SettledPose, settings: PenSettings): PenStatus {
    switch (stable) {
      case 'none':
        return { mode: 'none' }
      case 'draw':
        return { mode: 'draw', tool: this.active?.stroke.tool ?? settings.tool }
      case 'select':
        return { mode: 'select' }
      case 'fist':
        if (this.fistDone) return { mode: 'command', step: 'done' }
        return { mode: 'command', step: this.deps.canClear() ? 'hold' : 'empty' }
      default:
        return { mode: 'pause' }
    }
  }

  private setStatus(next: PenStatus): void {
    if (sameStatus(next, this.status)) return
    this.status = next
    this.deps.onStatus(next)
  }

  private output(pen: PenOverlay | null): FrameOutput {
    return {
      pen,
      activeStroke: this.active?.stroke ?? null,
      artboard: this.active?.artboard ?? null,
    }
  }
}

function modeOf(pose: SettledPose): PenMode {
  if (pose === 'none') return 'none'
  if (pose === 'draw') return 'draw'
  if (pose === 'select') return 'select'
  if (pose === 'fist') return 'command'
  return 'pause'
}

function strokeWidth(settings: PenSettings, artboard: Size): number {
  const width = settings.sizeShare * artboard.height
  return settings.tool === 'eraser' ? width * inkConfig.eraserScale : width
}

/** How many view pixels one artboard pixel covers. */
function artboardScale(artboard: Size, view: Size): number {
  if (artboard.width <= 0 || artboard.height <= 0) return 1
  return Math.max(view.width / artboard.width, view.height / artboard.height)
}

function sameStatus(a: PenStatus, b: PenStatus): boolean {
  if (a.mode !== b.mode) return false
  if (a.mode === 'draw' && b.mode === 'draw') return a.tool === b.tool
  if (a.mode === 'command' && b.mode === 'command') return a.step === b.step
  return true
}
