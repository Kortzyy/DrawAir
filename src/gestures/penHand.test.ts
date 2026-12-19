import { describe, expect, it } from 'vitest'
import type { HandSide } from '../vision/handedness.ts'
import type { TrackedHand } from '../vision/hands.ts'
import { choosePenHand } from './penHand.ts'

function hand(x: number, side: HandSide | null, sideScore = 0.95): TrackedHand {
  return {
    landmarks: Array.from({ length: 21 }, () => ({ x, y: 0.5, z: 0, visibility: 0 })),
    world: null,
    side,
    sideScore,
  }
}

const JUMP = 0.2

describe('choosePenHand', () => {
  it('finds no pen without hands', () => {
    expect(choosePenHand([], 'Right', null, false, JUMP)).toEqual({ index: -1, changed: false })
    expect(choosePenHand([], 'Right', { x: 0.5, y: 0.5 }, false, JUMP)).toEqual({ index: -1, changed: true })
  })

  it('gives the pen to the preferred hand', () => {
    const hands = [hand(0.2, 'Left'), hand(0.7, 'Right')]
    expect(choosePenHand(hands, 'Right', null, false, JUMP).index).toBe(1)
    expect(choosePenHand(hands, 'Left', null, false, JUMP).index).toBe(0)
  })

  it('lets a single hand draw whatever its label', () => {
    expect(choosePenHand([hand(0.4, 'Left')], 'Right', null, false, JUMP).index).toBe(0)
    expect(choosePenHand([hand(0.4, null)], 'Right', null, false, JUMP).index).toBe(0)
  })

  it('keeps the pen with a busy hand even if its label flips', () => {
    const hands = [hand(0.2, 'Right', 0.6), hand(0.7, 'Left', 0.9)]
    // The pen was at x 0.68 and that hand is mid-stroke.
    const choice = choosePenHand(hands, 'Right', { x: 0.68, y: 0.5 }, true, JUMP)
    expect(choice).toEqual({ index: 1, changed: false })
  })

  it('goes back to the preferred hand once the action is over', () => {
    const hands = [hand(0.2, 'Right'), hand(0.7, 'Left')]
    expect(choosePenHand(hands, 'Right', { x: 0.68, y: 0.5 }, false, JUMP)).toEqual({ index: 0, changed: true })
  })

  it('reports when the pen moves to a different hand', () => {
    expect(choosePenHand([hand(0.7, 'Right')], 'Right', { x: 0.69, y: 0.5 }, false, JUMP).changed).toBe(false)
    expect(choosePenHand([hand(0.2, 'Right')], 'Right', { x: 0.7, y: 0.5 }, false, JUMP).changed).toBe(true)
  })

  it('picks the less certain label when both hands carry the other label', () => {
    expect(choosePenHand([hand(0.2, 'Left', 0.9), hand(0.7, 'Left', 0.6)], 'Right', null, false, JUMP).index).toBe(1)
    expect(choosePenHand([hand(0.2, 'Left', 0.6), hand(0.7, 'Left', 0.9)], 'Right', null, false, JUMP).index).toBe(0)
  })

  it('picks the more certain one when both hands carry the preferred label', () => {
    expect(choosePenHand([hand(0.2, 'Right', 0.7), hand(0.7, 'Right', 0.95)], 'Right', null, false, JUMP).index).toBe(1)
    expect(choosePenHand([hand(0.2, 'Right', 0.95), hand(0.7, 'Right', 0.7)], 'Right', null, false, JUMP).index).toBe(0)
  })

  it('does not keep the pen with a busy hand that jumped too far to be the same hand', () => {
    // The pen was at x 0.2; the only hand near the old spot is gone, and the
    // remaining ones are farther than the jump limit.
    const hands = [hand(0.5, 'Left'), hand(0.9, 'Right')]
    expect(choosePenHand(hands, 'Right', { x: 0.2, y: 0.5 }, true, JUMP)).toEqual({ index: 1, changed: true })
  })

  it('treats a wrist exactly at the jump limit as the same hand', () => {
    // 0.5 - 0.25 is exactly 0.25 in floating point, so this is the limit itself.
    const hands = [hand(0.5, 'Left'), hand(0.9, 'Right')]
    expect(choosePenHand(hands, 'Right', { x: 0.25, y: 0.5 }, true, 0.25)).toEqual({ index: 0, changed: false })
    expect(choosePenHand(hands, 'Right', { x: 0.25, y: 0.5 }, true, 0.249)).toEqual({ index: 1, changed: true })
  })

  it('keeps the pen with the nearer of two hands that are both close', () => {
    const hands = [hand(0.45, 'Left'), hand(0.55, 'Left')]
    expect(choosePenHand(hands, 'Right', { x: 0.53, y: 0.5 }, true, JUMP)).toEqual({ index: 1, changed: false })
  })

  it('falls back to the label for a busy hand when nothing held the pen before', () => {
    const hands = [hand(0.2, 'Left'), hand(0.7, 'Right')]
    expect(choosePenHand(hands, 'Right', null, true, JUMP)).toEqual({ index: 1, changed: true })
  })
})
