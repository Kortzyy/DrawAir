// Reads a hand pose from MediaPipe's 3D hand points.
//
// Each finger is judged by its joints, not by counting fingertips in the
// picture: a finger is raised when its middle joint is nearly straight and its
// tip is clearly farther from the wrist than that joint. Distances are divided
// by the palm's length, so the result does not depend on hand size, and the 3D
// points keep their shape whether the finger points up, sideways or at the
// camera.

import { gestureConfig } from '../config/drawair.config.ts'
import type { Vec3 } from '../vision/hands.ts'
import { Landmark } from '../vision/landmarks.ts'

/**
 * draw: only the index finger raised. select: index and middle raised.
 * fist: all four fingers folded with the thumb against them. open: all four
 * raised. other: anything else, including a thumbs-up.
 */
export type Pose = 'draw' | 'select' | 'fist' | 'open' | 'other'

export type FingerName = 'index' | 'middle' | 'ring' | 'pinky'

export interface FingerReading {
  raised: boolean
  /** How far the middle joint bends, in degrees. 0 is perfectly straight. */
  bendDeg: number
  /** How much farther the tip is from the wrist than the middle joint, in palm lengths. */
  extension: number
}

export interface HandReading {
  pose: Pose
  fingers: Record<FingerName, FingerReading>
  /** Distance from the thumb tip to the index or middle finger, in palm lengths. */
  thumbGap: number
}

export interface PoseOptions {
  raisedMaxBendDeg: number
  raisedMinExtension: number
  fistThumbMaxGap: number
}

const FINGER_JOINTS: Record<FingerName, readonly [number, number, number, number]> = {
  index: [Landmark.INDEX_MCP, Landmark.INDEX_PIP, Landmark.INDEX_DIP, Landmark.INDEX_TIP],
  middle: [Landmark.MIDDLE_MCP, Landmark.MIDDLE_PIP, Landmark.MIDDLE_DIP, Landmark.MIDDLE_TIP],
  ring: [Landmark.RING_MCP, Landmark.RING_PIP, Landmark.RING_DIP, Landmark.RING_TIP],
  pinky: [Landmark.PINKY_MCP, Landmark.PINKY_PIP, Landmark.PINKY_DIP, Landmark.PINKY_TIP],
}

/** Points the thumb touches in a fist. */
const THUMB_REST = [Landmark.INDEX_PIP, Landmark.INDEX_DIP, Landmark.MIDDLE_PIP, Landmark.MIDDLE_DIP] as const

export function readHand(world: readonly Vec3[], options: PoseOptions = gestureConfig): HandReading | null {
  const wrist = world[Landmark.WRIST]
  const palm = distance(wrist, world[Landmark.MIDDLE_MCP])
  if (!(palm > 0)) return null

  const readFinger = ([mcp, pip, dip, tip]: readonly [number, number, number, number]): FingerReading => {
    const bendDeg = angleDeg(sub(world[pip], world[mcp]), sub(world[dip], world[pip]))
    const extension = (distance(wrist, world[tip]) - distance(wrist, world[pip])) / palm
    return {
      raised: bendDeg <= options.raisedMaxBendDeg && extension >= options.raisedMinExtension,
      bendDeg,
      extension,
    }
  }
  const fingers = {
    index: readFinger(FINGER_JOINTS.index),
    middle: readFinger(FINGER_JOINTS.middle),
    ring: readFinger(FINGER_JOINTS.ring),
    pinky: readFinger(FINGER_JOINTS.pinky),
  }
  const thumbTip = world[Landmark.THUMB_TIP]
  const thumbGap = Math.min(...THUMB_REST.map((i) => distance(thumbTip, world[i]))) / palm

  return { pose: poseOf(fingers, thumbGap, options), fingers, thumbGap }
}

/** The pose of a hand, or 'other' when its 3D points are missing. */
export function classifyPose(world: readonly Vec3[] | null, options: PoseOptions = gestureConfig): Pose {
  return world ? (readHand(world, options)?.pose ?? 'other') : 'other'
}

function poseOf(f: Record<FingerName, FingerReading>, thumbGap: number, options: PoseOptions): Pose {
  const { index, middle, ring, pinky } = f
  if (index.raised && !middle.raised && !ring.raised && !pinky.raised) return 'draw'
  if (index.raised && middle.raised && !ring.raised && !pinky.raised) return 'select'
  if (index.raised && middle.raised && ring.raised && pinky.raised) return 'open'
  if (!index.raised && !middle.raised && !ring.raised && !pinky.raised) {
    return thumbGap <= options.fistThumbMaxGap ? 'fist' : 'other'
  }
  return 'other'
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
}

function length(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z)
}

function distance(a: Vec3, b: Vec3): number {
  return length(sub(a, b))
}

function angleDeg(u: Vec3, v: Vec3): number {
  const lengths = length(u) * length(v)
  if (lengths === 0) return 180
  const cos = (u.x * v.x + u.y * v.y + u.z * v.z) / lengths
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI
}
