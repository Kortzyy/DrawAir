import { describe, expect, it } from 'vitest'
import { gestureConfig } from '../config/drawair.config.ts'
import type { Vec3 } from '../vision/hands.ts'
import { type FingerName, type Pose, type PoseOptions, classifyPose, readHand } from './pose.ts'
import { type SampleHand, sampleHands } from './sampleHands.ts'
import {
  CURLED,
  type FingerShape,
  type HandShape,
  STRAIGHT,
  placeHand,
  randomRotation,
  seededRandom,
  syntheticHand,
} from './syntheticHand.ts'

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

// Every combination of raised and folded fingers, on a hand built from bones
// and joint angles (syntheticHand.ts), so the rules are checked for hands no
// photo in sampleHands.ts shows.
const FINGERS = ['index', 'middle', 'ring', 'pinky'] as const

function shapeOf(raised: ReadonlySet<FingerName>, thumb: HandShape['thumb']): HandShape {
  const finger = (name: FingerName): FingerShape => (raised.has(name) ? STRAIGHT : CURLED)
  return { index: finger('index'), middle: finger('middle'), ring: finger('ring'), pinky: finger('pinky'), thumb }
}

function expectedPose(raised: ReadonlySet<FingerName>, thumb: HandShape['thumb']): Pose {
  const key = FINGERS.map((name) => (raised.has(name) ? '1' : '0')).join('')
  if (key === '1000') return 'draw'
  if (key === '1100') return 'select'
  if (key === '1111') return 'open'
  if (key === '0000') return thumb === 'tucked' ? 'fist' : 'other'
  return 'other'
}

const COMBINATIONS = Array.from({ length: 16 }, (_, bits) => new Set(FINGERS.filter((_, i) => bits & (1 << i))))
const THUMBS = ['tucked', 'out'] as const
const label = (raised: ReadonlySet<FingerName>) => (raised.size ? [...raised].join(' + ') : 'no fingers')

describe('classifyPose on every finger combination', () => {
  for (const raised of COMBINATIONS) {
    for (const thumb of THUMBS) {
      const expected = expectedPose(raised, thumb)
      it(`reads ${label(raised)} raised, thumb ${thumb}, as ${expected}`, () => {
        const reading = readHand(syntheticHand(shapeOf(raised, thumb)))
        expect(reading?.pose).toBe(expected)
        for (const name of FINGERS) expect(reading?.fingers[name].raised).toBe(raised.has(name))
      })
    }
  }

  it('gives each pose to exactly the combinations the rules name', () => {
    const counts = new Map<Pose, number>()
    for (const raised of COMBINATIONS) {
      for (const thumb of THUMBS) {
        const pose = classifyPose(syntheticHand(shapeOf(raised, thumb)))
        counts.set(pose, (counts.get(pose) ?? 0) + 1)
      }
    }
    // draw, select and open each come from one set of fingers, with the thumb
    // either way; a fist needs the thumb tucked; the other 25 are 'other'.
    expect(Object.fromEntries(counts)).toEqual({ draw: 2, select: 2, open: 2, fist: 1, other: 25 })
  })
})

describe('classifyPose wherever the hand is', () => {
  // Shoemake rotations cover every orientation evenly; 40 per shape is enough
  // to point the hand up, down, sideways and at the camera.
  const random = seededRandom(20261218)
  const placements = Array.from({ length: 40 }, () => ({
    rotation: randomRotation(random(), random(), random()),
    scale: 0.5 + random() * 1.5,
    offset: { x: random() * 2 - 1, y: random() * 2 - 1, z: random() * 2 - 1 },
  }))

  it('reads the same pose however the hand is turned, sized or moved', () => {
    for (const raised of COMBINATIONS) {
      for (const thumb of THUMBS) {
        const hand = syntheticHand(shapeOf(raised, thumb))
        const expected = expectedPose(raised, thumb)
        for (const { rotation, scale, offset } of placements) {
          expect(classifyPose(placeHand(hand, rotation, scale, offset))).toBe(expected)
        }
      }
    }
  })

  it('measures the same angles and distances however the hand is placed', () => {
    const hand = syntheticHand({ index: STRAIGHT, middle: { mcpDeg: 20, pipDeg: 35, dipDeg: 10 }, ring: CURLED, pinky: CURLED, thumb: 'tucked' })
    const before = readHand(hand)
    for (const { rotation, scale, offset } of placements) {
      const after = readHand(placeHand(hand, rotation, scale, offset))
      expect(after?.thumbGap).toBeCloseTo(before?.thumbGap ?? NaN, 9)
      for (const name of FINGERS) {
        // acos loses precision next to 0 degrees, so bends match to 0.0001 degrees.
        expect(after?.fingers[name].bendDeg).toBeCloseTo(before?.fingers[name].bendDeg ?? NaN, 4)
        expect(after?.fingers[name].extension).toBeCloseTo(before?.fingers[name].extension ?? NaN, 9)
      }
    }
  })
})

describe('readHand thresholds', () => {
  const indexOnly = (index: FingerShape, thumb: HandShape['thumb'] = 'out'): Vec3[] =>
    syntheticHand({ index, middle: CURLED, ring: CURLED, pinky: CURLED, thumb })

  it('measures how far the middle joint bends, in degrees', () => {
    for (const pipDeg of [0, 15, 30, 45, 60, 90]) {
      expect(readHand(indexOnly({ mcpDeg: 0, pipDeg, dipDeg: 0 }))?.fingers.index.bendDeg).toBeCloseTo(pipDeg, 6)
    }
  })

  it('counts a finger as raised up to the bend limit and folded past it', () => {
    const limit = gestureConfig.raisedMaxBendDeg
    expect(classifyPose(indexOnly({ mcpDeg: 0, pipDeg: limit - 1, dipDeg: 0 }))).toBe('draw')
    expect(classifyPose(indexOnly({ mcpDeg: 0, pipDeg: limit + 1, dipDeg: 0 }))).toBe('other')
  })

  it('does not count a finger bent at the knuckle back towards the wrist, even though it is straight', () => {
    // The middle joint is straight, but the tip is no farther from the wrist
    // than that joint, so the finger is folded down, not raised.
    const reading = readHand(indexOnly({ mcpDeg: 150, pipDeg: 0, dipDeg: 0 }))
    expect(reading?.fingers.index.bendDeg).toBeCloseTo(0, 6)
    expect(reading?.fingers.index.extension).toBeLessThan(gestureConfig.raisedMinExtension)
    expect(reading?.fingers.index.raised).toBe(false)
  })

  it('compares each reading with its own limit, limits included', () => {
    // A slightly bent index finger, read with limits just either side of what it measures.
    const hand = indexOnly({ mcpDeg: 25, pipDeg: 20, dipDeg: 10 })
    const { bendDeg, extension } = readHand(hand)?.fingers.index ?? { bendDeg: NaN, extension: NaN }
    const at = (changes: Partial<PoseOptions>) => readHand(hand, { ...gestureConfig, ...changes })?.fingers.index.raised
    expect(at({ raisedMaxBendDeg: bendDeg + 0.01 })).toBe(true)
    expect(at({ raisedMaxBendDeg: bendDeg })).toBe(true)
    expect(at({ raisedMaxBendDeg: bendDeg - 0.01 })).toBe(false)
    expect(at({ raisedMinExtension: extension - 0.01 })).toBe(true)
    expect(at({ raisedMinExtension: extension })).toBe(true)
    expect(at({ raisedMinExtension: extension + 0.01 })).toBe(false)
  })

  it('needs the thumb within its limit of the fingers for a fist', () => {
    const fist = syntheticHand(shapeOf(new Set(), 'tucked'))
    const { thumbGap } = readHand(fist) ?? { thumbGap: NaN }
    // The tucked thumb rests 1.2 cm from the index finger on a 9 cm palm.
    expect(thumbGap).toBeCloseTo(0.012 / 0.09, 6)
    expect(classifyPose(fist, { ...gestureConfig, fistThumbMaxGap: thumbGap + 0.01 })).toBe('fist')
    expect(classifyPose(fist, { ...gestureConfig, fistThumbMaxGap: thumbGap })).toBe('fist')
    expect(classifyPose(fist, { ...gestureConfig, fistThumbMaxGap: thumbGap - 0.01 })).toBe('other')
  })
})
