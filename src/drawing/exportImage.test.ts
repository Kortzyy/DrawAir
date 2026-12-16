import { describe, expect, it } from 'vitest'
import { backgroundColor, exportFileName, exportSize } from './exportImage.ts'

describe('PNG export', () => {
  it('keeps the drawing’s shape, with its longer side at the export size', () => {
    expect(exportSize({ width: 1280, height: 720 }, 1920)).toEqual({ width: 1920, height: 1080 })
    expect(exportSize({ width: 390, height: 844 }, 1920)).toEqual({ width: 887, height: 1920 })
    expect(exportSize({ width: 1, height: 5000 }, 100)).toEqual({ width: 1, height: 100 })
  })

  it('puts white, dark or nothing behind the drawing', () => {
    expect(backgroundColor('white')).toBe('#FFFFFF')
    expect(backgroundColor('dark')).toBe('#0A0E27')
    expect(backgroundColor('transparent')).toBeNull()
  })

  it('names files by the local date and time', () => {
    const date = new Date(2026, 0, 5, 9, 4, 7)
    expect(exportFileName('drawing', date)).toBe('drawair-2026-01-05-090407.png')
    expect(exportFileName('text', date)).toBe('drawair-text-2026-01-05-090407.txt')
  })
})
