import { describe, expect, it } from 'vitest'
import { DwellTimer } from './dwell.ts'

describe('DwellTimer', () => {
  it('fills while the pointer stays on a button, then presses once', () => {
    const dwell = new DwellTimer<string>(600)
    expect(dwell.update('undo', 0)).toEqual({ target: 'undo', progress: 0, press: false })
    expect(dwell.update('undo', 300).progress).toBeCloseTo(0.5)
    expect(dwell.update('undo', 600)).toEqual({ target: 'undo', progress: 0, press: true })
    // Holding still does not press again.
    expect(dwell.update('undo', 1500)).toEqual({ target: 'undo', progress: 0, press: false })
  })

  it('starts over on another button', () => {
    const dwell = new DwellTimer<string>(600)
    dwell.update('undo', 0)
    dwell.update('redo', 500)
    expect(dwell.update('redo', 900).press).toBe(false)
    expect(dwell.update('redo', 1100).press).toBe(true)
  })

  it('allows a second press after leaving and coming back', () => {
    const dwell = new DwellTimer<string>(600)
    dwell.update('undo', 0)
    expect(dwell.update('undo', 600).press).toBe(true)
    dwell.update(null, 700)
    dwell.update('undo', 800)
    expect(dwell.update('undo', 1400).press).toBe(true)
  })

  it('does nothing off the buttons', () => {
    const dwell = new DwellTimer<string>(600)
    expect(dwell.update(null, 0)).toEqual({ target: null, progress: 0, press: false })
    expect(dwell.update(null, 5000).press).toBe(false)
  })

  it('can be reset', () => {
    const dwell = new DwellTimer<string>(600)
    dwell.update('undo', 0)
    dwell.reset()
    expect(dwell.update('undo', 500).progress).toBe(0)
  })
})
