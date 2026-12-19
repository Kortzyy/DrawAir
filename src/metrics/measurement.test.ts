import { describe, expect, it } from 'vitest'
import type { FrameTiming } from '../vision/trackingLoop.ts'
import { MeasurementRecorder, quantile, spreadOf } from './measurement.ts'

const timing = (overrides: Partial<FrameTiming> = {}): FrameTiming => ({
  startedAt: 0,
  detectMs: 10,
  boostMs: null,
  captureTime: null,
  presentedFrames: null,
  ...overrides,
})

describe('quantile', () => {
  it('interpolates between the nearest values', () => {
    const sorted = [1, 2, 3, 4]
    expect(quantile(sorted, 0)).toBe(1)
    expect(quantile(sorted, 0.5)).toBe(2.5)
    expect(quantile(sorted, 1)).toBe(4)
    expect(quantile([7], 0.95)).toBe(7)
    expect(quantile([], 0.5)).toBeNaN()
  })

  it('finds the time 95 of 100 frames stay under', () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1)
    expect(spreadOf(values)).toEqual({ median: 50.5, p95: expect.closeTo(95.05, 9) })
    expect(spreadOf([])).toBeNull()
  })

  it('does not depend on the order the values came in', () => {
    expect(spreadOf([30, 10, 20])).toEqual(spreadOf([10, 20, 30]))
  })
})

describe('MeasurementRecorder', () => {
  /** A steady 30 fps camera for `seconds`, starting at `start`. */
  function steady(recorder: MeasurementRecorder, start: number, seconds: number, extra: (i: number) => Partial<FrameTiming> = () => ({})) {
    const frames = Math.round(seconds * 30)
    for (let i = 0; i < frames; i++) {
      const drawnAt = start + (i * 1000) / 30 + 5
      recorder.record(timing({ startedAt: drawnAt - 5, ...extra(i) }), drawnAt, 1)
    }
  }

  it('counts the frames analysed in the measured time', () => {
    const recorder = new MeasurementRecorder(1000, 30_000)
    steady(recorder, 1000, 30)
    const result = recorder.result()
    expect(result.frames).toBe(900)
    expect(result.trackingFps).toBeCloseTo(30, 9)
    expect(result.slowestSecond).toBe(30)
    expect(result.durationMs).toBe(30_000)
  })

  it('leaves out frames from before it started and after it ended', () => {
    const recorder = new MeasurementRecorder(1000, 2000)
    recorder.record(timing(), 999, 1)
    recorder.record(timing(), 1000, 1)
    recorder.record(timing(), 2999, 1)
    recorder.record(timing(), 3000, 1)
    expect(recorder.result().frames).toBe(2)
  })

  it('finds the slowest second, so a stall shows even when the average looks fine', () => {
    const recorder = new MeasurementRecorder(0, 10_000)
    // Ten seconds at 30 fps, except that the fourth second only gets 12 frames.
    for (let second = 0; second < 10; second++) {
      const frames = second === 3 ? 12 : 30
      for (let i = 0; i < frames; i++) recorder.record(timing(), second * 1000 + (i * 1000) / frames, 1)
    }
    const result = recorder.result()
    expect(result.slowestSecond).toBe(12)
    expect(result.trackingFps).toBeCloseTo(28.2, 9)
  })

  it('counts a second with no frames at all as the slowest', () => {
    const recorder = new MeasurementRecorder(0, 3000)
    recorder.record(timing(), 100, 1)
    recorder.record(timing(), 2100, 1)
    expect(recorder.result().slowestSecond).toBe(0)
  })

  it('has no slowest second when it ran for less than one', () => {
    const recorder = new MeasurementRecorder(0, 500)
    recorder.record(timing(), 100, 1)
    expect(recorder.result().slowestSecond).toBeNull()
  })

  it('sums up detection, boost and latency times', () => {
    const recorder = new MeasurementRecorder(0, 2000)
    for (let i = 0; i < 20; i++) {
      const drawnAt = 100 + i * 50
      recorder.record(timing({ detectMs: i + 1, boostMs: 2 * (i + 1), captureTime: drawnAt - 40 - i }), drawnAt, 1)
    }
    const result = recorder.result()
    expect(result.detectMs).toEqual({ median: 10.5, p95: expect.closeTo(19.05, 9) })
    expect(result.boostMs).toEqual({ median: 21, p95: expect.closeTo(38.1, 9) })
    expect(result.latencyMs?.median).toBeCloseTo(49.5, 9)
  })

  it('reports no boost time when the boost was off, and no latency when the browser gives no capture times', () => {
    const recorder = new MeasurementRecorder(0, 1000)
    steady(recorder, 0, 1)
    const result = recorder.result()
    expect(result.boostMs).toBeNull()
    expect(result.latencyMs).toBeNull()
    expect(result.cameraFps).toBeNull()
  })

  it('ignores latencies from a clock the browser did not sync', () => {
    const recorder = new MeasurementRecorder(0, 1000)
    recorder.record(timing({ captureTime: 0 }), 100, 1)
    recorder.record(timing({ captureTime: 500 }), 400, 1)
    recorder.record(timing({ captureTime: -5000 }), 600, 1)
    recorder.record(timing({ captureTime: 650 }), 700, 1)
    expect(recorder.result().latencyMs).toEqual({ median: 50, p95: 50 })
  })

  it('measures the camera’s own frame rate from the browser’s frame count', () => {
    const recorder = new MeasurementRecorder(0, 2000)
    // The camera sends 30 frames a second, but only every other one is analysed.
    steady(recorder, 0, 2, (i) => ({ presentedFrames: 100 + i }))
    const analysedEveryOther = new MeasurementRecorder(0, 2000)
    for (let i = 0; i < 60; i += 2) {
      analysedEveryOther.record(timing({ presentedFrames: 100 + i }), (i * 1000) / 30, 1)
    }
    expect(recorder.result().cameraFps).toBeCloseTo(30, 6)
    expect(analysedEveryOther.result().cameraFps).toBeCloseTo(30, 6)
    expect(analysedEveryOther.result().trackingFps).toBeCloseTo(15, 9)
  })

  it('starts counting again when the camera’s frame count starts over', () => {
    const recorder = new MeasurementRecorder(0, 2000)
    for (let i = 0; i < 15; i++) recorder.record(timing({ presentedFrames: 500 + i }), (i * 1000) / 30, 1)
    // A new camera: its count starts from 1.
    for (let i = 0; i < 30; i++) recorder.record(timing({ presentedFrames: 1 + i }), 1000 + (i * 1000) / 30, 1)
    expect(recorder.result().cameraFps).toBeCloseTo(30, 6)
  })

  it('reports the share of frames with a hand in view', () => {
    const recorder = new MeasurementRecorder(0, 1000)
    for (let i = 0; i < 10; i++) recorder.record(timing(), i * 100, i < 7 ? 1 : 0)
    expect(recorder.result().handShare).toBeCloseTo(0.7, 9)
    expect(new MeasurementRecorder(0, 1000).result().handShare).toBeNull()
  })

  it('tells how far along it is', () => {
    const recorder = new MeasurementRecorder(1000, 30_000)
    expect(recorder.progress(500)).toBe(0)
    expect(recorder.progress(16_000)).toBe(0.5)
    expect(recorder.finished(30_999)).toBe(false)
    expect(recorder.finished(31_000)).toBe(true)
    expect(recorder.progress(99_000)).toBe(1)
  })
})
