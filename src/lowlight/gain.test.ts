import { describe, expect, it } from 'vitest'
import { applyGains, exposureGain } from './gain.ts'

/** A brightness channel with `count` pixels of each value given. */
function brightness(...runs: Array<[value: number, count: number]>): Uint8Array {
  return Uint8Array.from(runs.flatMap(([value, count]) => Array<number>(count).fill(value)))
}

describe('exposureGain', () => {
  it('brings the bright end of a dark picture up to the target', () => {
    // 99 dark pixels at 20 and one at 30: the bright end is 30, not the lamp.
    expect(exposureGain(brightness([20, 98], [30, 1], [250, 1]), 150, 8)).toBe(5)
  })

  it('leaves a picture that is bright enough alone', () => {
    expect(exposureGain(brightness([200, 100]), 150, 8)).toBe(1)
  })

  it('never brightens more than the most it is allowed', () => {
    expect(exposureGain(brightness([3, 100]), 150, 8)).toBe(8)
    expect(exposureGain(brightness([0, 100]), 150, 8)).toBe(8)
  })

  it('reuses the counts it is given', () => {
    const counts = new Uint32Array(256)
    expect(exposureGain(brightness([50, 100]), 150, 8, counts)).toBe(3)
    expect(exposureGain(brightness([75, 100]), 150, 8, counts)).toBe(2)
  })
})

describe('applyGains', () => {
  it('multiplies red, green and blue alike, so colours keep their saturation', () => {
    const pixels = Uint8ClampedArray.from([40, 20, 10, 255])
    // Lifted to 60 by an exposure of 3, then raised to 89 by CLAHE: 3 × 90 / 61.
    applyGains(pixels, Uint8Array.of(60), Uint8Array.of(89), 3, 8)
    const gain = (3 * 90) / 61
    expect(Array.from(pixels)).toEqual([Math.round(40 * gain), Math.round(20 * gain), Math.round(10 * gain), 255])
    expect(pixels[0] / pixels[2]).toBeCloseTo(4, 1)
  })

  it('never darkens a pixel, and never brightens past the limit', () => {
    const pixels = Uint8ClampedArray.from([100, 100, 100, 255, 10, 10, 10, 255])
    // CLAHE lowered the first pixel and raised the second one a lot.
    applyGains(pixels, Uint8Array.of(100, 10), Uint8Array.of(60, 250), 1, 8)
    expect(Array.from(pixels)).toEqual([100, 100, 100, 255, 80, 80, 80, 255])
  })

  it('stops at white and makes the picture opaque', () => {
    const pixels = Uint8ClampedArray.from([200, 120, 60, 0])
    applyGains(pixels, Uint8Array.of(255), Uint8Array.of(255), 4, 8)
    expect(Array.from(pixels)).toEqual([255, 255, 240, 255])
  })

  it('refuses a brightness channel of the wrong size', () => {
    expect(() => applyGains(new Uint8ClampedArray(8), new Uint8Array(1), new Uint8Array(1), 1, 8)).toThrow()
  })
})
