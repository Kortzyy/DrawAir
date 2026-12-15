import { describe, expect, it } from 'vitest'
import { LetterTimer } from './letterTimer.ts'

describe('LetterTimer', () => {
  it('stays idle until a line has been written', () => {
    const timer = new LetterTimer(1000)
    expect(timer.update(0, false, 0)).toEqual({ phase: 'idle' })
    expect(timer.update(5000, false, 0)).toEqual({ phase: 'idle' })
  })

  it('reads the letter once the pen has been up for the pause, and only once', () => {
    const timer = new LetterTimer(1000)
    expect(timer.update(0, true, 0)).toEqual({ phase: 'idle' })
    expect(timer.update(100, false, 1)).toEqual({ phase: 'waiting', progress: 0 })
    expect(timer.update(600, false, 1)).toEqual({ phase: 'waiting', progress: 0.5 })
    expect(timer.update(1100, false, 1)).toEqual({ phase: 'read' })
    // The letter is still there until it is typed; the pause starts over.
    expect(timer.update(1133, false, 1)).toEqual({ phase: 'waiting', progress: 0 })
  })

  it('starts the pause over when another line begins', () => {
    const timer = new LetterTimer(1000)
    timer.update(0, false, 1)
    expect(timer.update(900, false, 1)).toMatchObject({ phase: 'waiting' })
    expect(timer.update(950, true, 1)).toEqual({ phase: 'idle' })
    expect(timer.update(1000, false, 2)).toEqual({ phase: 'waiting', progress: 0 })
    expect(timer.update(1900, false, 2)).toMatchObject({ phase: 'waiting' })
    expect(timer.update(2000, false, 2)).toEqual({ phase: 'read' })
  })

  it('forgets the pause when reset', () => {
    const timer = new LetterTimer(1000)
    timer.update(0, false, 1)
    timer.reset()
    expect(timer.update(1500, false, 1)).toEqual({ phase: 'waiting', progress: 0 })
  })
})
