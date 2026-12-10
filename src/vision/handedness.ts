// Which hand is which.
//
// MediaPipe Tasks Vision 1.3.0 documents its labels as "the subject's hands,
// not the viewer", and notes that "passing a horizontally mirrored image will
// invert these outputs". DrawAir always passes the camera's raw frames and
// mirrors only what is shown on screen, so the labels can be used as they are.

export type HandSide = 'Left' | 'Right'

export interface HandednessLabel {
  categoryName?: string
  score?: number
}

/** The DrawAir pipeline never mirrors the frames it sends to MediaPipe. */
export const INPUT_FRAMES_MIRRORED = false

export function subjectHand(
  categories: readonly HandednessLabel[] | undefined,
  inputMirrored: boolean = INPUT_FRAMES_MIRRORED,
): { side: HandSide | null; score: number } {
  const top = categories?.[0]
  const name = top?.categoryName
  if (name !== 'Left' && name !== 'Right') return { side: null, score: 0 }
  const side: HandSide = inputMirrored ? (name === 'Left' ? 'Right' : 'Left') : name
  return { side, score: top?.score ?? 0 }
}
