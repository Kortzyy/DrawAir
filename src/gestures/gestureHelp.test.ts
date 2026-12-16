import { describe, expect, it } from 'vitest'
import { GESTURE_HELP, gestureHelpFor } from './gestureHelp.ts'

const fistLine = (mode: 'draw' | 'write', fist: Parameters<typeof gestureHelpFor>[1]) =>
  gestureHelpFor(mode, fist).gestures.find((g) => g.pose === 'command')

describe('gesture help', () => {
  it('names what the fist does in Draw mode, as Settings say', () => {
    expect(fistLine('draw', 'clear')?.action).toBe('Clear')
    expect(fistLine('draw', 'undo')?.action).toBe('Undo')
    expect(fistLine('draw', 'save')?.action).toBe('Save')
    expect(fistLine('draw', 'none')).toMatchObject({ action: 'Fist: off', how: 'Settings can give it a job' })
  })

  it('keeps the other hand shapes as they are', () => {
    const help = gestureHelpFor('draw', 'none')
    expect(help.title).toBe(GESTURE_HELP.draw.title)
    expect(help.gestures.filter((g) => g.pose !== 'command')).toEqual(
      GESTURE_HELP.draw.gestures.filter((g) => g.pose !== 'command'),
    )
  })

  it('leaves Write mode alone, where the fist deletes the last letter', () => {
    expect(gestureHelpFor('write', 'none')).toBe(GESTURE_HELP.write)
    expect(fistLine('write', 'save')?.action).toBe('Delete')
  })
})
