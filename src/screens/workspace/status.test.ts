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
})
