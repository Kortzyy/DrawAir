import { describe, expect, it } from 'vitest'
import { Settled } from './settle.ts'

describe('Settled', () => {
  it('changes only after the new value has held long enough', () => {
    const count = new Settled(0, 300)
    expect(count.update(1, 0)).toBe(0)
    expect(count.update(1, 299)).toBe(0)
    expect(count.update(1, 300)).toBe(1)
  })

  it('ignores a value that flickers back', () => {
    const count = new Settled(2, 300)
    expect(count.update(1, 0)).toBe(2)
    expect(count.update(2, 100)).toBe(2)
    expect(count.update(1, 200)).toBe(2)
    // The hold time restarts with each new run of the value.
    expect(count.update(1, 450)).toBe(2)
    expect(count.update(1, 500)).toBe(1)
  })

  it('says when a new value is waiting', () => {
    const count = new Settled(0, 300)
    expect(count.changing).toBe(false)
    count.update(1, 0)
    expect(count.changing).toBe(true)
    count.update(0, 100)
    expect(count.changing).toBe(false)
    count.update(1, 200)
    count.update(1, 500)
    expect(count.value).toBe(1)
    expect(count.changing).toBe(false)
  })

  it('can be reset', () => {
    const count = new Settled(0, 300)
    count.update(2, 0)
    count.reset(0)
    expect(count.update(2, 100)).toBe(0)
    expect(count.value).toBe(0)
  })
})
