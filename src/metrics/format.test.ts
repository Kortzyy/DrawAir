import { describe, expect, it } from 'vitest'
import { formatFps, formatMs } from './format.ts'

describe('formatFps', () => {
  it('rounds to whole frames', () => {
    expect(formatFps(29.6)).toBe('30 fps')
    expect(formatFps(0)).toBe('0 fps')
  })

  it('shows a dash before there is a measurement', () => {
    expect(formatFps(null)).toBe('–')
  })
})

describe('formatMs', () => {
  it('keeps one decimal below 10 ms', () => {
    expect(formatMs(4.26)).toBe('4.3 ms')
  })

  it('rounds from 10 ms up', () => {
    expect(formatMs(12.6)).toBe('13 ms')
  })

  it('shows a dash before there is a measurement', () => {
    expect(formatMs(null)).toBe('–')
  })
})
