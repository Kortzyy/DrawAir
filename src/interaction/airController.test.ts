import { describe, expect, it } from 'vitest'
import { commandConfig, dwellConfig, gestureConfig, smoothingConfig } from '../config/drawair.config.ts'
import { type InkDocument, isBlank, type Stroke } from '../drawing/document.ts'
import { type SampleHand, sampleHands } from '../gestures/sampleHands.ts'
import type { HandSide } from '../vision/handedness.ts'
import type { TrackedHand } from '../vision/hands.ts'
import { AirController, type AirControllerDeps, type FrameOutput, type PenStatus } from './airController.ts'

const VIDEO = { width: 1280, height: 720 }
const FRAME_MS = 1000 / 30
/** Frames for a new pose to take over. */
const SETTLE = Math.ceil(gestureConfig.holdMs / FRAME_MS) + 2

/**
 * A recorded hand, moved so that its wrist is at (x, y) in the frame. Changing
 * pose keeps the wrist in place, as a real hand does.
 */
function place(sample: SampleHand, x: number, y: number, side: HandSide = sample.side): TrackedHand {
  const [wristX, wristY] = sample.landmarks[0]
  return {
    landmarks: sample.landmarks.map(([lx, ly, lz]) => ({
      x: x + (lx - wristX) * 0.25,
      y: y + (ly - wristY) * 0.4,
      z: lz,
      visibility: 0,
    })),
    world: sample.world.map(([wx, wy, wz]) => ({ x: wx, y: wy, z: wz })),
    side,
    sideScore: 0.95,
  }
}

function setup() {
  let doc: InkDocument = { artboard: null, strokes: [] }
  const committed: Stroke[] = []
  const statuses: PenStatus[] = []
  const presses: string[] = []
  const highlights: Array<string | null> = []
  const state = {
    target: null as string | null,
    clears: 0,
    penHand: 'Right' as HandSide,
    fistHoldMs: commandConfig.fistHoldMs.clear as number,
    pressMs: dwellConfig.pressMs.medium as number,
    /** Something other than the drawing that the fist can remove, as typed text in Air Writing. */
    extra: false,
  }
  const deps: AirControllerDeps<string> = {
    settings: () => ({
      penHand: state.penHand,
      tool: 'brush',
      color: '#22D3EE',
      sizeShare: 0.012,
      fistHoldMs: state.fistHoldMs,
      smoothing: smoothingConfig.medium,
      pressMs: state.pressMs,
    }),
    document: () => doc,
    commitStroke: (stroke, artboard) => {
      committed.push(stroke)
      doc = { artboard: doc.artboard ?? artboard, strokes: [...doc.strokes, stroke] }
    },
    canClear: () => state.extra || !isBlank(doc),
    clear: () => {
      if (state.extra) {
        state.extra = false
        state.clears++
        return true
      }
      if (doc.strokes.length === 0) return false
      doc = { artboard: null, strokes: [] }
      state.clears++
      return true
    },
    hitTest: () => state.target,
    press: (target) => presses.push(target),
    highlight: (target) => highlights.push(target),
    onStatus: (status) => statuses.push(status),
  }
  const controller = new AirController(deps)
  let now = 1000
  let last: FrameOutput = { pen: null, activeStroke: null, artboard: null }
  const step = (hands: TrackedHand[], frames = 1, view = VIDEO, mirrored = false) => {
    for (let i = 0; i < frames; i++) {
      last = controller.update({ hands, now, video: VIDEO, view, mirrored })
      now += FRAME_MS
    }
    return last
  }
  /** Moves a hand in a straight line, one frame per step. */
  const sweep = (sample: SampleHand, from: number, to: number, frames: number, y = 0.5) => {
    for (let i = 0; i < frames; i++) step([place(sample, from + ((to - from) * i) / (frames - 1), y)])
    return last
  }
  const leave = () => step([], Math.ceil(gestureConfig.lostHandMs / FRAME_MS) + 1)
  return { controller, step, sweep, leave, committed, statuses, presses, highlights, state, get doc() { return doc } }
}

describe('AirController drawing', () => {
  it('draws a line with the index finger and ends it when the hand leaves', () => {
    const t = setup()
    t.sweep(sampleHands.pointingUp, 0.3, 0.6, 30)
    expect(t.committed).toHaveLength(0)
    expect(t.step([]).activeStroke).not.toBeNull()
    t.leave()
    expect(t.committed).toHaveLength(1)
    const points = t.committed[0].points
    const tipAt = (x: number) => place(sampleHands.pointingUp, x, 0.5).landmarks[8].x * VIDEO.width
    // The line starts where the finger started: the frames spent recognising
    // the pose are kept, not lost.
    expect(points[0].x).toBeCloseTo(tipAt(0.3), -1)
    expect(points.at(-1)!.x).toBeGreaterThan(tipAt(0.58))
    expect(t.committed[0]).toMatchObject({ tool: 'brush', color: '#22D3EE' })
    expect(t.committed[0].width).toBeCloseTo(0.012 * VIDEO.height)
    expect(t.statuses.map((s) => s.mode)).toEqual(['draw', 'none'])
  })

  it('keeps one line through a missed frame or a one-frame flicker', () => {
    const t = setup()
    t.sweep(sampleHands.pointingUp, 0.3, 0.4, 10)
    t.step([], 2)
    t.step([place(sampleHands.openRight, 0.41, 0.5)])
    t.sweep(sampleHands.pointingUp, 0.42, 0.5, 10)
    t.leave()
    expect(t.committed).toHaveLength(1)
  })

  it('lifts the pen cleanly when two fingers go up', () => {
    const t = setup()
    t.sweep(sampleHands.pointingUp, 0.3, 0.5, 20)
    const lastDrawn = place(sampleHands.pointingUp, 0.5, 0.5).landmarks[8].x * VIDEO.width
    // The hand keeps moving while the middle finger rises.
    t.sweep(sampleHands.victory, 0.51, 0.7, 20)
    expect(t.committed).toHaveLength(1)
    // Nothing drawn while the pose was changing: the line ends where the
    // index finger was before the middle finger started to rise.
    expect(t.committed[0].points.at(-1)!.x).toBeLessThanOrEqual(lastDrawn + 1)
    expect(t.statuses.at(-1)).toEqual({ mode: 'select' })
  })

  it('draws again after pausing with an open hand', () => {
    const t = setup()
    t.sweep(sampleHands.pointingUp, 0.2, 0.3, 10)
    t.sweep(sampleHands.openRight, 0.3, 0.4, 10)
    t.sweep(sampleHands.pointingUp, 0.4, 0.5, 10)
    t.leave()
    expect(t.committed).toHaveLength(2)
    expect(t.statuses.map((s) => s.mode)).toEqual(['draw', 'pause', 'draw', 'none'])
  })

  it('places lines under the fingertip in a mirrored, cropped view', () => {
    const t = setup()
    const view = { width: 720, height: 720 }
    const hand = place(sampleHands.pointingUp, 0.5, 0.5)
    const tip = hand.landmarks[8]
    for (let i = 0; i < 10; i++) t.step([hand], 1, view, true)
    const out = t.step([hand], 1, view, true)
    // A 16:9 frame covering a square view is cropped at the sides and flipped.
    const drawnWidth = (720 / 720) * 1280
    expect(out.pen?.tip.x).toBeCloseTo((720 - drawnWidth) / 2 + (1 - tip.x) * drawnWidth, 3)
    expect(out.pen?.tip.y).toBeCloseTo(tip.y * 720, 3)
    // On the artboard it lands where the mirrored picture shows it.
    expect(out.activeStroke?.points.at(-1)?.x).toBeCloseTo((1 - tip.x) * VIDEO.width, 3)
    expect(out.activeStroke?.points.at(-1)?.y).toBeCloseTo(tip.y * VIDEO.height, 3)
  })
})

describe('AirController pointer', () => {
  it('presses the button under the pointer once it has dwelt', () => {
    const t = setup()
    t.state.target = 'undo'
    t.step([place(sampleHands.victory, 0.5, 0.5)], SETTLE)
    expect(t.highlights).toEqual(['undo'])
    const fill = t.step([place(sampleHands.victory, 0.5, 0.5)], 6).pen?.dwell ?? 0
    expect(fill).toBeGreaterThan(0)
    expect(fill).toBeLessThan(1)
    expect(t.presses).toEqual([])
    t.step([place(sampleHands.victory, 0.5, 0.5)], Math.ceil(dwellConfig.pressMs.medium / FRAME_MS))
    expect(t.presses).toEqual(['undo'])
    // Staying on the button does not press it again.
    t.step([place(sampleHands.victory, 0.5, 0.5)], 40)
    expect(t.presses).toEqual(['undo'])
    expect(t.committed).toHaveLength(0)
  })

  it('takes its press time from the settings, even during a press', () => {
    const t = setup()
    t.state.target = 'undo'
    t.state.pressMs = dwellConfig.pressMs.long
    t.step([place(sampleHands.victory, 0.5, 0.5)], SETTLE + Math.ceil(dwellConfig.pressMs.short / FRAME_MS) + 1)
    expect(t.presses).toEqual([])
    // The press time is changed to short: the time already spent on the button counts.
    t.state.pressMs = dwellConfig.pressMs.short
    t.step([place(sampleHands.victory, 0.5, 0.5)], 1)
    expect(t.presses).toEqual(['undo'])
  })

  it('clears the highlight when the pointer pose ends', () => {
    const t = setup()
    t.state.target = 'brush'
    t.step([place(sampleHands.victory, 0.5, 0.5)], SETTLE)
    t.step([place(sampleHands.openRight, 0.5, 0.5)], SETTLE)
    expect(t.highlights).toEqual(['brush', null])
  })
})

describe('AirController fist', () => {
  const holdFrames = SETTLE + Math.ceil(commandConfig.fistHoldMs.clear / FRAME_MS) + 1

  it('clears the canvas after the fist is held, once', () => {
    const t = setup()
    t.sweep(sampleHands.pointingUp, 0.3, 0.5, 15)
    const ring = t.step([place(sampleHands.fist, 0.5, 0.5)], 15).pen?.fist
    expect(ring?.progress).toBeGreaterThan(0)
    expect(t.state.clears).toBe(0)
    t.step([place(sampleHands.fist, 0.5, 0.5)], holdFrames)
    expect(t.state.clears).toBe(1)
    expect(t.doc.strokes).toHaveLength(0)
    expect(t.statuses.slice(-2)).toEqual([
      { mode: 'command', step: 'hold' },
      { mode: 'command', step: 'done' },
    ])
    // Holding on does not clear again, and the ring is gone.
    const after = t.step([place(sampleHands.fist, 0.5, 0.5)], holdFrames)
    expect(t.state.clears).toBe(1)
    expect(after.pen?.fist).toBeNull()
  })

  it('does not clear when the fist opens early', () => {
    const t = setup()
    t.sweep(sampleHands.pointingUp, 0.3, 0.5, 15)
    t.step([place(sampleHands.fist, 0.5, 0.5)], 20)
    t.step([place(sampleHands.openRight, 0.5, 0.5)], 10)
    t.step([place(sampleHands.fist, 0.5, 0.5)], 20)
    expect(t.state.clears).toBe(0)
  })

  it('says there is nothing to clear on an empty canvas, without a ring', () => {
    const t = setup()
    const out = t.step([place(sampleHands.fist, 0.5, 0.5)], holdFrames)
    expect(t.state.clears).toBe(0)
    expect(t.statuses.at(-1)).toEqual({ mode: 'command', step: 'empty' })
    expect(out.pen?.fist).toBeNull()
  })

  it('takes its hold time from the settings', () => {
    const t = setup()
    t.state.fistHoldMs = 300
    t.sweep(sampleHands.pointingUp, 0.3, 0.5, 15)
    t.step([place(sampleHands.fist, 0.5, 0.5)], SETTLE + Math.ceil(300 / FRAME_MS) + 1)
    expect(t.state.clears).toBe(1)
  })

  it('asks the page whether there is anything to remove, not only the drawing', () => {
    const t = setup()
    t.state.extra = true
    const ring = t.step([place(sampleHands.fist, 0.5, 0.5)], 15).pen?.fist
    expect(ring?.progress).toBeGreaterThan(0)
    t.step([place(sampleHands.fist, 0.5, 0.5)], holdFrames)
    expect(t.state.clears).toBe(1)
    expect(t.statuses.at(-1)).toEqual({ mode: 'command', step: 'done' })
    // A new fist finds nothing left.
    t.step([place(sampleHands.openRight, 0.5, 0.5)], SETTLE)
    t.step([place(sampleHands.fist, 0.5, 0.5)], holdFrames)
    expect(t.state.clears).toBe(1)
    expect(t.statuses.at(-1)).toEqual({ mode: 'command', step: 'empty' })
  })

  it('does not treat a thumbs-up as a fist', () => {
    const t = setup()
    t.sweep(sampleHands.pointingUp, 0.3, 0.5, 15)
    t.step([place(sampleHands.thumbUp, 0.5, 0.5)], holdFrames)
    expect(t.state.clears).toBe(0)
    expect(t.statuses.at(-1)).toEqual({ mode: 'pause' })
  })
})

describe('AirController pen hand', () => {
  it('follows the drawing hand chosen in settings', () => {
    const t = setup()
    const left = (x: number) => place(sampleHands.pointingUp, x, 0.5, 'Left')
    const right = (x: number) => place(sampleHands.openRight, x, 0.5, 'Right')
    for (let i = 0; i < 20; i++) t.step([left(0.2 + i * 0.01), right(0.7)])
    t.leave()
    expect(t.committed).toHaveLength(0)

    t.state.penHand = 'Left'
    for (let i = 0; i < 20; i++) t.step([left(0.2 + i * 0.01), right(0.7)])
    t.leave()
    expect(t.committed).toHaveLength(1)
  })
})
