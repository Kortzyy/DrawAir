import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../vision/hands.ts'
import { classifyPose, readHand } from './pose.ts'
import { type SampleHand, sampleHands } from './sampleHands.ts'

const world = (hand: SampleHand): Vec3[] => hand.world.map(([x, y, z]) => ({ x, y, z }))

describe('classifyPose on real MediaPipe output', () => {
  it('reads index finger up as drawing', () => {
    expect(classifyPose(world(sampleHands.pointingUp))).toBe('draw')
  })

  it('reads index and middle fingers up as the pointer', () => {
    expect(classifyPose(world(sampleHands.victory))).toBe('select')
  })

  it('reads a closed fist as a fist', () => {
    expect(classifyPose(world(sampleHands.fist))).toBe('fist')
  })

  it('does not mistake a thumbs-up for a fist', () => {
    const reading = readHand(world(sampleHands.thumbUp))
    expect(reading?.pose).toBe('other')
    expect(Object.values(reading?.fingers ?? {}).every((f) => !f.raised)).toBe(true)
  })

  it('reads open hands as open', () => {
    expect(classifyPose(world(sampleHands.openLeft))).toBe('open')
    expect(classifyPose(world(sampleHands.openRight))).toBe('open')
  })

  it('leaves a clear margin around every threshold', () => {
    // Raised fingers bend little and reach well past their middle joint;
    // folded ones bend a lot and curl back towards the wrist.
    for (const hand of Object.values(sampleHands)) {
      const reading = readHand(world(hand))
      for (const finger of Object.values(reading?.fingers ?? {})) {
        if (finger.raised) {
          expect(finger.bendDeg).toBeLessThan(40)
          expect(finger.extension).toBeGreaterThan(0.2)
        } else {
          expect(finger.bendDeg > 60 || finger.extension < -0.1).toBe(true)
        }
      }
    }
  })
})

describe('classifyPose edge cases', () => {
  it('returns other when the 3D points are missing', () => {
    expect(classifyPose(null)).toBe('other')
  })

  it('returns other for a degenerate hand', () => {
    const flat = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }))
    expect(readHand(flat)).toBeNull()
    expect(classifyPose(flat)).toBe('other')
  })

  it('does not depend on the hand being turned or scaled', () => {
    const points = world(sampleHands.pointingUp)
    // Turn the hand 90 degrees to point sideways and make it twice as big.
    const turned = points.map((p) => ({ x: -p.y * 2, y: p.x * 2, z: p.z * 2 }))
    expect(classifyPose(turned)).toBe('draw')
  })
})
