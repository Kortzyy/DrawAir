import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { debounce } from './debounce.ts'

describe('debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('runs once, after a burst of calls has been quiet for the delay', () => {
    const run = vi.fn()
    const save = debounce(run, 500)
    save()
    vi.advanceTimersByTime(300)
    save()
    vi.advanceTimersByTime(300)
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(200)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('runs at once when flushed, and not again later', () => {
    const run = vi.fn()
    const save = debounce(run, 500)
    save()
    save.flush()
    expect(run).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1000)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('does nothing when flushed with no run waiting', () => {
    const run = vi.fn()
    debounce(run, 500).flush()
    expect(run).not.toHaveBeenCalled()
  })

  it('drops a waiting run when cancelled', () => {
    const run = vi.fn()
    const save = debounce(run, 500)
    save()
    save.cancel()
    vi.advanceTimersByTime(1000)
    expect(run).not.toHaveBeenCalled()
  })
})
