// The one-line status shown at the top of the workspace, worked out from the
// camera, the tracker and the pen. Kept separate from the component so it is tested.

import type { CameraState } from '../../camera/useCamera.ts'
import type { PenStatus } from '../../interaction/airController.ts'
import type { WorkspaceMode } from '../../state/settingsStore.ts'
import type { TrackerState } from '../../vision/useHandTracking.ts'

export type StatusTone = 'neutral' | 'busy' | 'good' | 'warn' | 'bad' | 'draw' | 'select' | 'pause' | 'command'
export type StatusIcon =
  | 'loading'
  | 'camera-off'
  | 'alert'
  | 'hand'
  | 'tracking'
  | 'draw'
  | 'write'
  | 'erase'
  | 'select'
  | 'pause'
  | 'fist'

export interface WorkspaceStatus {
  tone: StatusTone
  icon: StatusIcon
  text: string
}

const NO_PEN: PenStatus = { mode: 'none' }

const COMMAND_WORDS = {
  draw: { hold: 'Hold to clear', empty: 'Nothing to clear', done: 'Cleared' },
  write: { hold: 'Hold to delete', empty: 'Nothing to delete', done: 'Deleted' },
} as const

export function workspaceStatus(
  camera: CameraState,
  tracker: TrackerState,
  handCount: number,
  pen: PenStatus = NO_PEN,
  mode: WorkspaceMode = 'draw',
): WorkspaceStatus {
  switch (camera.phase) {
    case 'checking':
      return { tone: 'busy', icon: 'loading', text: 'Checking camera…' }
    case 'starting':
      return { tone: 'busy', icon: 'loading', text: 'Starting camera…' }
    case 'needs-permission':
      return { tone: 'neutral', icon: 'camera-off', text: 'Camera off' }
    case 'error':
      return { tone: 'bad', icon: 'alert', text: 'Camera problem' }
    case 'live':
      break
  }
  if (tracker.phase === 'loading') return { tone: 'busy', icon: 'loading', text: 'Loading hand tracking…' }
  if (tracker.phase === 'error') return { tone: 'bad', icon: 'alert', text: 'Hand tracking stopped' }
  switch (pen.mode) {
    case 'draw':
      if (mode === 'write') return { tone: 'draw', icon: 'write', text: 'Writing' }
      return pen.tool === 'eraser'
        ? { tone: 'draw', icon: 'erase', text: 'Erasing' }
        : { tone: 'draw', icon: 'draw', text: 'Drawing' }
    case 'select':
      return { tone: 'select', icon: 'select', text: 'Select' }
    case 'pause':
      return { tone: 'pause', icon: 'pause', text: 'Paused' }
    case 'command': {
      // In Write mode the fist deletes the last letter instead of clearing.
      const words = mode === 'write' ? COMMAND_WORDS.write : COMMAND_WORDS.draw
      return { tone: 'command', icon: 'fist', text: words[pen.step] }
    }
    case 'none':
      break
  }
  if (handCount === 0) return { tone: 'warn', icon: 'hand', text: 'No hands in view' }
  return { tone: 'good', icon: 'tracking', text: handCount === 1 ? 'Tracking 1 hand' : `Tracking ${handCount} hands` }
}
