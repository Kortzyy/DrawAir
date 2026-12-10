// The one-line status shown at the top of the workspace, worked out from the
// camera and tracker states. Kept separate from the component so it is tested.

import type { CameraState } from '../../camera/useCamera.ts'
import type { TrackerState } from '../../vision/useHandTracking.ts'

export type StatusTone = 'neutral' | 'busy' | 'good' | 'warn' | 'bad'
export type StatusIcon = 'loading' | 'camera-off' | 'alert' | 'hand' | 'tracking'

export interface WorkspaceStatus {
  tone: StatusTone
  icon: StatusIcon
  text: string
}

export function workspaceStatus(camera: CameraState, tracker: TrackerState, handCount: number): WorkspaceStatus {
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
  if (handCount === 0) return { tone: 'warn', icon: 'hand', text: 'No hands in view' }
  return { tone: 'good', icon: 'tracking', text: handCount === 1 ? 'Tracking 1 hand' : `Tracking ${handCount} hands` }
}
