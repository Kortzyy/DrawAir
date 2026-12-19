// A simple 3D hand for the pose tests, built from bones and joint angles, so a
// test can raise or fold any finger by an exact amount and then turn, move or
// resize the whole hand. sampleHands.ts has real MediaPipe output for real
// photos; this file covers the cases no photo shows. Only the tests import it.

import type { Vec3 } from '../vision/hands.ts'
import { LANDMARK_COUNT, Landmark } from '../vision/landmarks.ts'

/** How far each joint of a finger bends towards the palm, in degrees. 0 is straight. */
export interface FingerShape {
  mcpDeg: number
  pipDeg: number
  dipDeg: number
}

export const STRAIGHT: FingerShape = { mcpDeg: 0, pipDeg: 0, dipDeg: 0 }
/** A finger folded into the palm, as in a fist. */
export const CURLED: FingerShape = { mcpDeg: 70, pipDeg: 100, dipDeg: 60 }

export type FingerName = 'index' | 'middle' | 'ring' | 'pinky'

export interface HandShape {
  index: FingerShape
  middle: FingerShape
  ring: FingerShape
  pinky: FingerShape
  /** 'tucked' rests the thumb tip on the index finger, as in a fist; 'out' holds it away. */
  thumb: 'tucked' | 'out'
}

// The hand's own axes: y runs from the wrist to the fingers, x across the
// palm, and the fingers curl towards +z. Sizes are an adult hand's, in metres;
// the palm (wrist to the base of the middle finger) is 9 cm.
const BASES: Record<FingerName, Vec3> = {
  index: { x: 0.022, y: 0.085, z: 0 },
  middle: { x: 0, y: 0.09, z: 0 },
  ring: { x: -0.02, y: 0.083, z: 0 },
  pinky: { x: -0.038, y: 0.07, z: 0 },
}
const BONES: Record<FingerName, readonly [number, number, number]> = {
  index: [0.039, 0.024, 0.02],
  middle: [0.044, 0.028, 0.022],
  ring: [0.041, 0.027, 0.022],
  pinky: [0.032, 0.02, 0.019],
}
const FIRST_JOINT: Record<FingerName, number> = {
  index: Landmark.INDEX_MCP,
  middle: Landmark.MIDDLE_MCP,
  ring: Landmark.RING_MCP,
  pinky: Landmark.PINKY_MCP,
}

const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
const scaled = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s })
/** The direction of a bone bent `deg` degrees from straight, towards the palm. */
const along = (deg: number): Vec3 => ({ x: 0, y: Math.cos((deg * Math.PI) / 180), z: Math.sin((deg * Math.PI) / 180) })

/** The 21 points of a hand with the given finger shapes, in its own axes. */
export function syntheticHand(shape: HandShape): Vec3[] {
  const points: Vec3[] = Array.from({ length: LANDMARK_COUNT }, () => ({ x: 0, y: 0, z: 0 }))
  for (const name of ['index', 'middle', 'ring', 'pinky'] as const) {
    const { mcpDeg, pipDeg, dipDeg } = shape[name]
    const [first, second, third] = BONES[name]
    const mcp = BASES[name]
    const pip = add(mcp, scaled(along(mcpDeg), first))
    const dip = add(pip, scaled(along(mcpDeg + pipDeg), second))
    const tip = add(dip, scaled(along(mcpDeg + pipDeg + dipDeg), third))
    const at = FIRST_JOINT[name]
    points[at] = mcp
    points[at + 1] = pip
    points[at + 2] = dip
    points[at + 3] = tip
  }
  points[Landmark.THUMB_CMC] = { x: 0.025, y: 0.02, z: 0.005 }
  points[Landmark.THUMB_MCP] = { x: 0.045, y: 0.04, z: 0.012 }
  points[Landmark.THUMB_IP] = { x: 0.058, y: 0.058, z: 0.018 }
  points[Landmark.THUMB_TIP] =
    shape.thumb === 'tucked'
      ? add(points[Landmark.INDEX_PIP], { x: 0, y: 0, z: 0.012 })
      : { x: 0.085, y: 0.07, z: 0.01 }
  return points
}

/** A rotation as a 3 x 3 matrix, from a unit quaternion. */
export type Rotation = readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]]

/** A random rotation, evenly spread over every orientation (Shoemake's method), from numbers in [0, 1). */
export function randomRotation(u1: number, u2: number, u3: number): Rotation {
  const a = Math.sqrt(1 - u1)
  const b = Math.sqrt(u1)
  const [w, x, y, z] = [a * Math.sin(2 * Math.PI * u2), a * Math.cos(2 * Math.PI * u2), b * Math.sin(2 * Math.PI * u3), b * Math.cos(2 * Math.PI * u3)]
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
  ]
}

/** Turns, resizes and moves a hand, as a different pose of the arm or a different person would. */
export function placeHand(points: readonly Vec3[], rotation: Rotation, scale: number, offset: Vec3): Vec3[] {
  return points.map((p) => ({
    x: (rotation[0][0] * p.x + rotation[0][1] * p.y + rotation[0][2] * p.z) * scale + offset.x,
    y: (rotation[1][0] * p.x + rotation[1][1] * p.y + rotation[1][2] * p.z) * scale + offset.y,
    z: (rotation[2][0] * p.x + rotation[2][1] * p.y + rotation[2][2] * p.z) * scale + offset.z,
  }))
}

/** Repeatable random numbers in [0, 1), so a failing case can be found again. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}
