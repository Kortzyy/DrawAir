import { describe, expect, it } from 'vitest'
import { isWorkspaceMode, sanitize } from './settingsStore.ts'

describe('saved settings', () => {
  it('keeps the values this version offers', () => {
    expect(
      sanitize({ mirrored: false, penHand: 'Left', brushSize: 'L', mode: 'write', charset: 'digits', statsOpen: true }),
    ).toEqual({ mirrored: false, penHand: 'Left', brushSize: 'L', mode: 'write', charset: 'digits', statsOpen: true })
  })

  it('drops values it does not know, so the defaults apply', () => {
    expect(sanitize({ mode: 'paint', charset: 'kanji', statsOpen: 'yes', penHand: 'Both' })).toEqual({})
    expect(sanitize(null)).toEqual({})
    expect(sanitize('mirrored')).toEqual({})
  })

  it('knows the two modes', () => {
    expect(isWorkspaceMode('draw')).toBe(true)
    expect(isWorkspaceMode('write')).toBe(true)
    expect(isWorkspaceMode('erase')).toBe(false)
  })
})
