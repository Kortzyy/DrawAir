// Picks the hand that holds the pen.
//
// Settings name the drawing hand (the right one unless changed). A hand that
// is in the middle of something (a line, a button press, a fist hold) keeps
// the pen while it stays in view, even if MediaPipe briefly swaps its
// Left/Right label. When only one hand is in view it holds the pen whatever
// its label, because labels can be wrong for a single hand at the frame's edge.

import type { HandSide } from '../vision/handedness.ts'
import type { TrackedHand } from '../vision/hands.ts'
import { Landmark } from '../vision/landmarks.ts'

export interface PenChoice {
  /** Index of the pen hand in the frame's hands, or -1 when there is none. */
  index: number
  /** True when this is not the hand that held the pen in the previous frame. */
  changed: boolean
}

export interface Point2 {
  x: number
  y: number
}

/**
 * @param previousWrist where the pen hand's wrist was last frame (0..1 frame
 *   coordinates), or null if no hand held the pen
 * @param busy whether the pen hand is in the middle of an action
 * @param maxJump how far a wrist may move between frames and still be the same hand
 */
export function choosePenHand(
  hands: readonly TrackedHand[],
  preferred: HandSide,
  previousWrist: Point2 | null,
  busy: boolean,
  maxJump: number,
): PenChoice {
  if (hands.length === 0) return { index: -1, changed: previousWrist !== null }

  // The hand nearest to where the pen was, if it is close enough to be the same one.
  let nearest = -1
  if (previousWrist) {
    let best = maxJump
    hands.forEach((hand, i) => {
      const d = distance(wristOf(hand), previousWrist)
      if (d <= best) {
        best = d
        nearest = i
      }
    })
  }
  if (busy && nearest >= 0) return { index: nearest, changed: false }

  let index = -1
  let bestScore = -1
  hands.forEach((hand, i) => {
    if (hand.side === preferred && hand.sideScore > bestScore) {
      bestScore = hand.sideScore
      index = i
    }
  })
  if (index < 0 && hands.length === 1) index = 0
  if (index < 0) {
    // Two hands and neither has the preferred label: take the one whose label is least certain.
    let lowest = Infinity
    hands.forEach((hand, i) => {
      if (hand.sideScore < lowest) {
        lowest = hand.sideScore
        index = i
      }
    })
  }
  return { index, changed: index !== nearest }
}

export function wristOf(hand: TrackedHand): Point2 {
  const wrist = hand.landmarks[Landmark.WRIST]
  return { x: wrist.x, y: wrist.y }
}

function distance(a: Point2, b: Point2): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
