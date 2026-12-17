import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PausableTimer } from './pausableTimer.ts'

describe('a timer that can be held', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('runs once, when its time is up', () => {
    const done = vi.fn()
    new PausableTimer(done, 6000).resume()
    vi.advanceTimersByTime(5999)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(done).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(60000)
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('does not start by itself', () => {
    const done = vi.fn()
    new PausableTimer(done, 1000)
    vi.advanceTimersByTime(5000)
    expect(done).not.toHaveBeenCalled()
  })

  it('does not count the time it is held', () => {
    const done = vi.fn()
    const timer = new PausableTimer(done, 6000)
    timer.resume()
    vi.advanceTimersByTime(4000)
    timer.pause()
    vi.advanceTimersByTime(60000)
    expect(done).not.toHaveBeenCalled()
    timer.resume()
    vi.advanceTimersByTime(1999)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('runs at least a little longer after a hold near the end', () => {
    const done = vi.fn()
    const timer = new PausableTimer(done, 6000, 2000)
    timer.resume()
    vi.advanceTimersByTime(5900)
    timer.pause()
    timer.resume()
    vi.advanceTimersByTime(1999)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('keeps its full time when held before it starts', () => {
    const done = vi.fn()
    const timer = new PausableTimer(done, 6000, 2000)
    timer.pause()
    timer.resume()
    vi.advanceTimersByTime(5999)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('ignores a second resume while running', () => {
    const done = vi.fn()
    const timer = new PausableTimer(done, 1000)
    timer.resume()
    vi.advanceTimersByTime(600)
    timer.resume()
    vi.advanceTimersByTime(400)
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('never runs once cancelled', () => {
    const done = vi.fn()
    const timer = new PausableTimer(done, 1000)
    timer.resume()
    timer.cancel()
    timer.resume()
    vi.advanceTimersByTime(5000)
    expect(done).not.toHaveBeenCalled()
  })
})
