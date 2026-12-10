// The hands found in one frame, in the shape the rest of DrawAir uses.

import type { HandLandmarkerResult, NormalizedLandmark } from '@mediapipe/tasks-vision'
import { type HandSide, subjectHand } from './handedness.ts'
import { LANDMARK_COUNT } from './landmarks.ts'

export interface TrackedHand {
  /** 21 points, x and y from 0 to 1 across the camera frame. */
  landmarks: readonly NormalizedLandmark[]
  /** The person's own left or right hand, or null if MediaPipe did not say. */
  side: HandSide | null
  /** MediaPipe's confidence in `side`, from 0 to 1. */
  sideScore: number
}

export function toTrackedHands(result: Pick<HandLandmarkerResult, 'landmarks' | 'handedness'>): TrackedHand[] {
  const hands: TrackedHand[] = []
  result.landmarks.forEach((landmarks, i) => {
    if (landmarks.length !== LANDMARK_COUNT) return
    const { side, score } = subjectHand(result.handedness?.[i])
    hands.push({ landmarks, side, sideScore: score })
  })
  return hands
}
