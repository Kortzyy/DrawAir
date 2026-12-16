// The words that teach the gestures, for the guide in the workspace and the
// home page. Each mode lists the same four hand shapes, with what they do there.

import type { FistAction, WorkspaceMode } from '../state/settingsStore.ts'
import { Landmark } from '../vision/landmarks.ts'
import type { POSE_GLYPHS } from './poseGlyphs.ts'

export type GlyphPose = keyof typeof POSE_GLYPHS

export interface GestureHelp {
  /** The hand shape, and the color of its mode. */
  pose: GlyphPose
  action: string
  how: string
  /** Fingertips to highlight in the drawing of the hand. */
  tips: readonly number[]
}

const POINT = [Landmark.INDEX_TIP]

const HOLD_FIST = 'Hold a fist until the ring fills'

/** The fist's line in Draw mode, which Settings can change. */
const FIST_IN_DRAW: Record<FistAction, Pick<GestureHelp, 'action' | 'how'>> = {
  clear: { action: 'Clear', how: HOLD_FIST },
  undo: { action: 'Undo', how: HOLD_FIST },
  save: { action: 'Save', how: HOLD_FIST },
  none: { action: 'Fist: off', how: 'Settings can give it a job' },
}

export const GESTURE_HELP: Record<WorkspaceMode, { title: string; gestures: readonly GestureHelp[] }> = {
  draw: {
    title: 'Raise your hand, about an arm’s length from the camera',
    gestures: [
      { pose: 'draw', action: 'Draw', how: 'Index finger up', tips: POINT },
      { pose: 'select', action: 'Point and press', how: 'Two fingers up. Hold still on a button to press it', tips: POINT },
      { pose: 'pause', action: 'Pause', how: 'Open hand', tips: [] },
      { pose: 'command', ...FIST_IN_DRAW.clear, tips: [] },
    ],
  },
  write: {
    title: 'Write one letter at a time, then pause for a second',
    gestures: [
      { pose: 'draw', action: 'Write', how: 'Index finger up. Draw the letter’s lines', tips: POINT },
      { pose: 'pause', action: 'Lift the pen', how: 'Open hand between lines. Wait a second to finish', tips: [] },
      { pose: 'select', action: 'Point and press', how: 'Two fingers up. Hold still on a button to press it', tips: POINT },
      { pose: 'command', action: 'Delete', how: 'Hold a fist to delete the last letter', tips: [] },
    ],
  },
}

/** The help for a mode, with the fist doing what Settings say in Draw mode. */
export function gestureHelpFor(mode: WorkspaceMode, fist: FistAction): (typeof GESTURE_HELP)[WorkspaceMode] {
  const help = GESTURE_HELP[mode]
  if (mode !== 'draw') return help
  return {
    ...help,
    gestures: help.gestures.map((g) => (g.pose === 'command' ? { ...g, ...FIST_IN_DRAW[fist] } : g)),
  }
}
