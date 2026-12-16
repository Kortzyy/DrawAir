import { describe, expect, it } from 'vitest'
import type { FrameTiming } from '../vision/trackingLoop.ts'
import { TrackingMeter } from './trackingMeter.ts'

const frame = (overrides: Partial<FrameTiming>): FrameTiming => ({
  startedAt: 0,
  detectMs: 10,
  boostMs: null,
  captureTime: null,
  presentedFrames: null,
  ...overrides,
})

describe('TrackingMeter', () => {
  it('reports nothing before any frame', () => {
    const meter = new TrackingMeter()
    expect(meter.snapshot(0)).toEqual({
      trackingFps: null,
      cameraFps: null,
      detectMs: null,
      boostMs: null,
      latencyMs: null,
    })
  })

  it('measures tracking rate, camera rate, detection time and latency', () => {
    const meter = new TrackingMeter()
    // The camera runs at 30 fps but only every second frame is analysed.
    for (let i = 0; i <= 30; i++) {
      const presented = i * 2
      const capturedAt = (presented * 1000) / 30
      const drawnAt = capturedAt + 40
      meter.record(frame({ startedAt: capturedAt + 25, detectMs: 12, captureTime: capturedAt, presentedFrames: presented }), drawnAt)
    }
    const end = (60 * 1000) / 30 + 40
    const snap = meter.snapshot(end)
    expect(snap.trackingFps).toBeCloseTo(15, 5)
    expect(snap.cameraFps).toBeCloseTo(30, 5)
    expect(snap.detectMs).toBeCloseTo(12, 5)
    expect(snap.latencyMs).toBeCloseTo(40, 5)
  })

  it('leaves latency empty when the browser gives no capture time', () => {
    const meter = new TrackingMeter()
    meter.record(frame({}), 100)
    meter.record(frame({}), 133)
    expect(meter.snapshot(133).latencyMs).toBeNull()
  })

  it('averages the low-light boost time while it is on, and forgets it once it is off', () => {
    const meter = new TrackingMeter()
    meter.record(frame({ boostMs: 6 }), 100)
    meter.record(frame({ boostMs: 8 }), 133)
    expect(meter.snapshot(133).boostMs).toBeCloseTo(7, 5)
    meter.record(frame({ boostMs: null }), 166)
    expect(meter.snapshot(166).boostMs).toBeNull()
  })

  it('ignores latency readings that cannot be right', () => {
    const meter = new TrackingMeter()
    meter.record(frame({ captureTime: 500 }), 100) // captured after it was drawn
    meter.record(frame({ captureTime: 1 }), 900_000) // a different clock
    expect(meter.snapshot(900_000).latencyMs).toBeNull()
  })
})
