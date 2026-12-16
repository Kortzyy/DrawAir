import { describe, expect, it } from 'vitest'
import { workspaceStatus } from './status.ts'

const ready = { phase: 'ready', delegate: 'GPU', cpuReason: null } as const

describe('workspaceStatus', () => {
  it('describes the camera before it is live', () => {
    expect(workspaceStatus({ phase: 'checking' }, ready, 0).text).toBe('Checking camera…')
    expect(workspaceStatus({ phase: 'starting' }, ready, 0).text).toBe('Starting camera…')
    expect(workspaceStatus({ phase: 'needs-permission' }, ready, 0).text).toBe('Camera off')
    expect(workspaceStatus({ phase: 'error', kind: 'in-use' }, ready, 0)).toMatchObject({ tone: 'bad', text: 'Camera problem' })
  })

  it('waits for the tracker once the camera is live', () => {
    expect(workspaceStatus({ phase: 'live' }, { phase: 'loading' }, 0).text).toBe('Loading hand tracking…')
    expect(workspaceStatus({ phase: 'live' }, { phase: 'error', message: 'x' }, 0).tone).toBe('bad')
  })

  it('counts the hands in view', () => {
    expect(workspaceStatus({ phase: 'live' }, ready, 0)).toMatchObject({ tone: 'warn', text: 'No hands in view' })
    expect(workspaceStatus({ phase: 'live' }, ready, 1).text).toBe('Tracking 1 hand')
    expect(workspaceStatus({ phase: 'live' }, ready, 2).text).toBe('Tracking 2 hands')
  })

  it('names the pen mode with a word, not only a color', () => {
    const live = { phase: 'live' } as const
    expect(workspaceStatus(live, ready, 1, { mode: 'draw', tool: 'brush' })).toMatchObject({
      tone: 'draw',
      icon: 'draw',
      text: 'Drawing',
    })
    expect(workspaceStatus(live, ready, 1, { mode: 'draw', tool: 'eraser' }).text).toBe('Erasing')
    expect(workspaceStatus(live, ready, 1, { mode: 'select' }).text).toBe('Select')
    expect(workspaceStatus(live, ready, 1, { mode: 'pause' }).text).toBe('Paused')
    expect(workspaceStatus(live, ready, 1, { mode: 'command', step: 'hold' }).text).toBe('Hold to clear')
    expect(workspaceStatus(live, ready, 1, { mode: 'command', step: 'empty' }).text).toBe('Nothing to clear')
    expect(workspaceStatus(live, ready, 1, { mode: 'command', step: 'done' }).text).toBe('Cleared')
  })

  it('uses Air Writing words in Write mode', () => {
    const live = { phase: 'live' } as const
    expect(workspaceStatus(live, ready, 1, { mode: 'draw', tool: 'brush' }, 'write')).toMatchObject({
      icon: 'write',
      text: 'Writing',
    })
    expect(workspaceStatus(live, ready, 1, { mode: 'command', step: 'hold' }, 'write').text).toBe('Hold to delete')
    expect(workspaceStatus(live, ready, 1, { mode: 'command', step: 'empty' }, 'write').text).toBe('Nothing to delete')
    expect(workspaceStatus(live, ready, 1, { mode: 'command', step: 'done' }, 'write').text).toBe('Deleted')
    expect(workspaceStatus(live, ready, 1, { mode: 'pause' }, 'write').text).toBe('Paused')
  })

  it('names the fist’s job from Settings in Draw mode, but not in Write mode', () => {
    const live = { phase: 'live' } as const
    const fist = (step: 'hold' | 'empty' | 'done', action: 'undo' | 'save' | 'none', mode: 'draw' | 'write' = 'draw') =>
      workspaceStatus(live, ready, 1, { mode: 'command', step }, mode, action).text
    expect(fist('hold', 'undo')).toBe('Hold to undo')
    expect(fist('empty', 'undo')).toBe('Nothing to undo')
    expect(fist('done', 'save')).toBe('Saving')
    expect(fist('empty', 'save')).toBe('Nothing new to save')
    expect(fist('hold', 'none')).toBe('Fist is off')
    expect(fist('hold', 'save', 'write')).toBe('Hold to delete')
  })

  it('shows the pen mode as soon as it is known, even before the hand count settles', () => {
    expect(workspaceStatus({ phase: 'live' }, ready, 0, { mode: 'draw', tool: 'brush' }).text).toBe('Drawing')
  })

  it('falls back to the hand count while the pose is being read', () => {
    expect(workspaceStatus({ phase: 'live' }, ready, 2, { mode: 'none' }).text).toBe('Tracking 2 hands')
  })
})
