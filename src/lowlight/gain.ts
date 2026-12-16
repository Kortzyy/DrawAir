// The arithmetic of the low-light boost, kept apart from OpenCV so that it can
// be tested on its own. The worker (lowLight.worker.ts) runs OpenCV for the
// parts that need it and these for the rest.
//
// The boost multiplies each pixel's red, green and blue by the same gain, so a
// dark hand gets brighter without losing its skin colour. Evening out only the
// brightness channel was tried first: it washed the colours out and made hand
// detection no better in the tests.

/**
 * The gain that brings the bright end of the picture up to `target` (out of
 * 255), like a camera's auto exposure. The bright end is the brightness that
 * only 1 pixel in 100 is above, so a few lamps or reflections do not count.
 * The gain is never below 1, so a picture that is bright enough is left alone,
 * and never above `maxGain`.
 */
export function exposureGain(
  brightness: Uint8Array,
  target: number,
  maxGain: number,
  counts: Uint32Array = new Uint32Array(256),
): number {
  counts.fill(0)
  for (let i = 0; i < brightness.length; i++) counts[brightness[i]]++
  const allowedAbove = brightness.length / 100
  let seen = 0
  let high = 0
  for (let value = 255; value >= 0; value--) {
    seen += counts[value]
    if (seen > allowedAbove) {
      high = value
      break
    }
  }
  return clamp(target / Math.max(high, 1), 1, maxGain)
}

/**
 * Brightens an RGBA picture in place. `lifted` is its brightness after the
 * exposure gain, and `equalized` the same after CLAHE. Each pixel is
 * multiplied by the exposure gain and by how much CLAHE raised the brightness
 * around it, between 1 and `maxGain` in all. The picture ends up opaque.
 */
export function applyGains(
  pixels: Uint8ClampedArray,
  lifted: Uint8Array,
  equalized: Uint8Array,
  exposure: number,
  maxGain: number,
): void {
  if (pixels.length !== lifted.length * 4 || equalized.length !== lifted.length) {
    throw new Error('The picture and its brightness are not the same size.')
  }
  for (let p = 0, i = 0; p < lifted.length; p++, i += 4) {
    const gain = clamp((exposure * (equalized[p] + 1)) / (lifted[p] + 1), 1, maxGain)
    // A Uint8ClampedArray rounds, and stops at 255.
    pixels[i] *= gain
    pixels[i + 1] *= gain
    pixels[i + 2] *= gain
    pixels[i + 3] = 255
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
