import { beforeEach, describe, expect, it } from 'vitest'
import { tutorialConfig } from '../config/drawair.config.ts'
import type { Stroke } from '../drawing/document.ts'
import { lineLength, stepAfter, TUTORIAL_STEPS, useTutorial } from './tutorialStore.ts'

const ARTBOARD = { width: 1280, height: 720 }
const line = (length: number): Stroke => ({
  tool: 'brush',
  color: '#22D3EE',
  width: 8,
  points: [
    { x: 100, y: 100 },
    { x: 100 + length, y: 100 },
  ],
})
const tutorial = () => useTutorial.getState()

/** Finishes the current step and moves on. */
function pass(step: (typeof TUTORIAL_STEPS)[number]) {
  tutorial().complete(step)
  tutorial().advance()
}

describe('the hand tutorial', () => {
  beforeEach(() => {
    useTutorial.setState(useTutorial.getInitialState(), true)
  })

  it('goes through its steps in order and stays on the last', () => {
    expect(TUTORIAL_STEPS).toEqual(['hand', 'draw', 'pause', 'press', 'fist', 'done'])
    expect(stepAfter('hand')).toBe('draw')
    expect(stepAfter('fist')).toBe('done')
    expect(stepAfter('done')).toBe('done')
  })

  it('measures a line along its points', () => {
    expect(lineLength([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 10 }])).toBe(11)
    expect(lineLength([{ x: 5, y: 5 }])).toBe(0)
  })

  it('moves on only once the current step is done', () => {
    tutorial().start('write')
    expect(tutorial()).toMatchObject({ active: true, step: 'hand', stepDone: false, returnTo: 'write' })
    tutorial().advance()
    expect(tutorial().step).toBe('hand')
    // Doing a later step early does not count.
    tutorial().complete('press')
    expect(tutorial().stepDone).toBe(false)
    tutorial().complete('hand')
    expect(tutorial().stepDone).toBe(true)
    tutorial().advance()
    expect(tutorial()).toMatchObject({ step: 'draw', stepDone: false })
  })

  it('counts a practice line once it is long enough', () => {
    tutorial().start('draw')
    pass('hand')
    const enough = tutorialConfig.minLineShare * ARTBOARD.height
    tutorial().addLine(line(enough - 1), ARTBOARD)
    expect(tutorial().stepDone).toBe(false)
    tutorial().addLine(line(enough + 1), ARTBOARD)
    expect(tutorial().stepDone).toBe(true)
    expect(tutorial().lines.strokes).toHaveLength(2)
    expect(tutorial().lines.artboard).toEqual(ARTBOARD)
  })

  it('clears the practice lines with the fist, which finishes the fist step', () => {
    tutorial().start('draw')
    pass('hand')
    tutorial().addLine(line(500), ARTBOARD)
    tutorial().advance()
    pass('pause')
    pass('press')
    expect(tutorial().step).toBe('fist')
    expect(tutorial().clearLines()).toBe(true)
    expect(tutorial().lines.strokes).toEqual([])
    expect(tutorial().stepDone).toBe(true)
    tutorial().advance()
    expect(tutorial().step).toBe('done')
    // The closing card is not a step to do.
    tutorial().complete('done')
    expect(tutorial().stepDone).toBe(false)
  })

  it('forgets everything when stopped', () => {
    tutorial().start('draw')
    tutorial().addLine(line(500), ARTBOARD)
    tutorial().stop()
    expect(tutorial()).toMatchObject({ active: false, step: 'hand', stepDone: false })
    expect(tutorial().lines.strokes).toEqual([])
    // Nothing counts while it is not running.
    tutorial().complete('hand')
    expect(tutorial().stepDone).toBe(false)
  })
})
