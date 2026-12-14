// The hands found in one frame, in the shape the rest of DrawAir uses.

import type { HandLandmarkerResult, NormalizedLandmark } from '@mediapipe/tasks-vision'
import { type HandSide, subjectHand } from './handedness.ts'
import { LANDMARK_COUNT } from './landmarks.ts'

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface TrackedHand {
  /** 21 points, x and y from 0 to 1 across the camera frame. */
  landmarks: readonly NormalizedLandmark[]
  /**
   * The same 21 points in metres around the hand's centre, or null if MediaPipe
   * did not give them. Finger poses are read from these, because they keep
   * their real 3D shape however far away or turned the hand is.
   */
  world: readonly Vec3[] | null
  /** The person's own left or right hand, or null if MediaPipe did not say. */
  side: HandSide | null
  /** MediaPipe's confidence in `side`, from 0 to 1. */
  sideScore: number
}

type ResultParts = Pick<HandLandmarkerResult, 'landmarks' | 'handedness'> &
  Partial<Pick<HandLandmarkerResult, 'worldLandmarks'>>

export function toTrackedHands(result: ResultParts): TrackedHand[] {
  const hands: TrackedHand[] = []
  result.landmarks.forEach((landmarks, i) => {
    if (landmarks.length !== LANDMARK_COUNT) return
    const { side, score } = subjectHand(result.handedness?.[i])
    const world = result.worldLandmarks?.[i]
    hands.push({ landmarks, world: world?.length === LANDMARK_COUNT ? world : null, side, sideScore: score })
  })
  return hands
}
