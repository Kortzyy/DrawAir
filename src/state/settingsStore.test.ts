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

  it('keeps the Phase 5 settings when they are valid', () => {
    const saved = {
      cameraPicture: false,
      plainBackground: 'white',
      exportBackground: 'transparent',
      sensitivity: 'high',
      smoothing: 'low',
      pressTime: 'long',
      fistAction: 'save',
      letterPause: 'short',
      lowLightBoost: true,
      tutorialSeen: true,
    }
    expect(sanitize(saved)).toEqual(saved)
  })

  it('drops Phase 5 settings it does not know', () => {
    expect(
      sanitize({
        cameraPicture: 'no',
        plainBackground: 'camera',
        exportBackground: 'jpeg',
        sensitivity: 'max',
        smoothing: 2,
        pressTime: 'instant',
        fistAction: 'explode',
        letterPause: null,
        lowLightBoost: 'on',
        tutorialSeen: 1,
      }),
    ).toEqual({})
  })

  it('knows the two modes', () => {
    expect(isWorkspaceMode('draw')).toBe(true)
    expect(isWorkspaceMode('write')).toBe(true)
    expect(isWorkspaceMode('erase')).toBe(false)
  })
})
