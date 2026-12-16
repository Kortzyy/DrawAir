// The hand tutorial: five steps, each finished by doing it with your hand,
// as MediaPipe sees it. Lines drawn during the tutorial are practice: they go
// into their own drawing, which the fist step clears, and the real drawing is
// left alone.

import { create } from 'zustand'
import { tutorialConfig } from '../config/drawair.config.ts'
import { EMPTY_DOCUMENT, type InkDocument, type InkPoint, type Stroke } from '../drawing/document.ts'
import type { Size } from '../mapping/viewMapping.ts'
import type { WorkspaceMode } from '../state/settingsStore.ts'

export type TutorialStep = 'hand' | 'draw' | 'pause' | 'press' | 'fist' | 'done'

/** The steps in order. 'done' is the closing card, not a step to do. */
export const TUTORIAL_STEPS: readonly TutorialStep[] = ['hand', 'draw', 'pause', 'press', 'fist', 'done']

export function stepAfter(step: TutorialStep): TutorialStep {
  return TUTORIAL_STEPS[Math.min(TUTORIAL_STEPS.indexOf(step) + 1, TUTORIAL_STEPS.length - 1)]
}

/** The length of a line, in the units of its points. */
export function lineLength(points: readonly InkPoint[]): number {
  let length = 0
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  }
  return length
}

interface TutorialState {
  active: boolean
  step: TutorialStep
  /** True for a moment after the current step is done, before the next one shows. */
  stepDone: boolean
  /** Practice lines. */
  lines: InkDocument
  /** The mode to go back to afterwards. */
  returnTo: WorkspaceMode
  start: (returnTo: WorkspaceMode) => void
  stop: () => void
  /** Marks `step` done, if it is the current step. */
  complete: (step: TutorialStep) => void
  /** Moves on to the next step once the current one is done. */
  advance: () => void
  addLine: (stroke: Stroke, artboard: Size) => void
  /** The fist's command during the tutorial: clears the practice lines. */
  clearLines: () => boolean
}

export const useTutorial = create<TutorialState>()((set, get) => ({
  active: false,
  step: 'hand',
  stepDone: false,
  lines: EMPTY_DOCUMENT,
  returnTo: 'draw',
  start: (returnTo) => set({ active: true, step: 'hand', stepDone: false, lines: EMPTY_DOCUMENT, returnTo }),
  stop: () => set({ active: false, step: 'hand', stepDone: false, lines: EMPTY_DOCUMENT }),
  complete: (step) => {
    const state = get()
    if (state.active && state.step === step && !state.stepDone && step !== 'done') set({ stepDone: true })
  },
  advance: () => {
    const { active, step, stepDone } = get()
    if (active && stepDone) set({ step: stepAfter(step), stepDone: false })
  },
  addLine: (stroke, artboard) => {
    const lines = get().lines
    const board = lines.artboard ?? artboard
    set({ lines: { artboard: board, strokes: [...lines.strokes, stroke] } })
    if (lineLength(stroke.points) >= tutorialConfig.minLineShare * board.height) get().complete('draw')
  },
  clearLines: () => {
    set({ lines: EMPTY_DOCUMENT })
    get().complete('fist')
    return true
  },
}))
