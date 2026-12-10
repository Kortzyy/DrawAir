import { describe, expect, it } from 'vitest'
import { CounterRate, RateMeter, RollingAverage } from './meters.ts'

describe('RateMeter', () => {
  it('reports about 30 per second for ticks every 33.3 ms', () => {
    const meter = new RateMeter(1000)
    let t = 0
    for (let i = 0; i < 60; i++) {
      meter.tick(t)
      t += 1000 / 30
    }
    expect(meter.rate(t - 1000 / 30)).toBeCloseTo(30, 5)
  })

  it('returns null with fewer than two ticks', () => {
    const meter = new RateMeter(1000)
    expect(meter.rate(0)).toBeNull()
    meter.tick(10)
    expect(meter.rate(10)).toBeNull()
  })

  it('forgets ticks older than its window', () => {
    const meter = new RateMeter(1000)
    meter.tick(0)
    meter.tick(100)
    expect(meter.rate(100)).toBeCloseTo(10, 5)
    expect(meter.rate(2000)).toBeNull()
  })
})

describe('RollingAverage', () => {
  it('averages only the most recent values', () => {
    const avg = new RollingAverage(3)
    expect(avg.value).toBeNull()
    avg.push(10)
    avg.push(20)
    expect(avg.value).toBe(15)
    avg.push(30)
    avg.push(40)
    expect(avg.value).toBe(30)
  })

  it('starts over after reset', () => {
    const avg = new RollingAverage(5)
    avg.push(7)
    avg.reset()
    expect(avg.value).toBeNull()
  })
})

describe('CounterRate', () => {
  it('measures frames per second from a frame counter', () => {
    const rate = new CounterRate(1000)
    // 30 frames per second, sampled every other frame (missed callbacks).
    for (let frame = 0; frame <= 60; frame += 2) rate.push((frame * 1000) / 30, frame)
    expect(rate.rate(2000)).toBeCloseTo(30, 5)
  })

  it('returns null until there are two samples', () => {
    const rate = new CounterRate(1000)
    expect(rate.rate(0)).toBeNull()
    rate.push(0, 5)
    expect(rate.rate(0)).toBeNull()
  })

  it('starts over when the counter goes backwards', () => {
    const rate = new CounterRate(1000)
    rate.push(0, 100)
    rate.push(100, 103)
    rate.push(200, 1)
    expect(rate.rate(200)).toBeNull()
    rate.push(300, 4)
    expect(rate.rate(300)).toBeCloseTo(30, 5)
  })

  it('forgets samples older than the window', () => {
    const rate = new CounterRate(1000)
    rate.push(0, 0)
    rate.push(500, 15)
    rate.push(5000, 15)
    expect(rate.rate(5000)).toBeNull()
  })
})
