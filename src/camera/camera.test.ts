import { describe, expect, it } from 'vitest'
import { CameraError, classifyCameraError } from './camera.ts'

const domError = (name: string) => Object.assign(new Error(name), { name })

describe('classifyCameraError', () => {
  it.each([
    ['NotAllowedError', 'permission-denied'],
    ['NotFoundError', 'not-found'],
    ['NotReadableError', 'in-use'],
    ['OverconstrainedError', 'device-gone'],
    ['SecurityError', 'insecure-context'],
    ['NotSupportedError', 'unsupported'],
    ['AbortError', 'unknown'],
  ])('maps %s to %s', (name, kind) => {
    expect(classifyCameraError(domError(name))).toBe(kind)
  })

  it('keeps the kind of an existing CameraError', () => {
    expect(classifyCameraError(new CameraError('unsupported'))).toBe('unsupported')
  })

  it('handles values that are not errors', () => {
    expect(classifyCameraError('boom')).toBe('unknown')
    expect(classifyCameraError(null)).toBe('unknown')
  })
})
