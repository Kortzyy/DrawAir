import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HandTracker } from './handTracker.ts'
import { type FrameBooster, type FrameTiming, startTrackingLoop } from './trackingLoop.ts'

// Stand-ins for the browser: a video element that shows a frame when the test
// says so, the browser's repaint timer, and a hand tracker and boost that
// record what they are given.

const HAVE_CURRENT_DATA = 2

class FakeVideo {
  readyState = 4
  videoWidth = 640
  videoHeight = 360
  currentTime = 0
  private nextId = 1
  private readonly pending = new Map<number, VideoFrameRequestCallback>()

  requestVideoFrameCallback(callback: VideoFrameRequestCallback): number {
    const id = this.nextId++
    this.pending.set(id, callback)
    return id
  }

  cancelVideoFrameCallback(id: number): void {
    this.pending.delete(id)
  }

  /** The camera delivers a new frame. */
  frame(metadata: Partial<VideoFrameCallbackMetadata> = {}): void {
    const callbacks = [...this.pending.values()]
    this.pending.clear()
    for (const callback of callbacks) callback(performance.now(), metadata as VideoFrameCallbackMetadata)
  }

  /** How many frame callbacks are waiting. */
  get waiting(): number {
    return this.pending.size
  }
}

/** A video element from a browser without requestVideoFrameCallback. */
const plainVideo = () => ({ readyState: 4, videoWidth: 640, videoHeight: 360, currentTime: 0 })

const repaints = new Map<number, FrameRequestCallback>()
let nextRepaint = 1
const repaint = () => {
  const callbacks = [...repaints.values()]
  repaints.clear()
  for (const callback of callbacks) callback(performance.now())
}

const RESULT = { landmarks: [], worldLandmarks: [], handedness: [], handednesses: [] } as unknown as HandLandmarkerResult

function fakeTracker() {
  const detect = vi.fn((_image: unknown, _timestampMs: number) => RESULT)
  const tracker: HandTracker = { delegate: 'GPU', cpuReason: null, detect, setConfidence: vi.fn(async () => {}), close: vi.fn() }
  return { tracker, detect }
}

function callbacks() {
  const results: Array<{ timing: FrameTiming; boosted: ImageBitmap | null }> = []
  const onResult = vi.fn((_result: HandLandmarkerResult, timing: FrameTiming, boosted: ImageBitmap | null) => {
    results.push({ timing, boosted })
  })
  const onError = vi.fn()
  return { onResult, onError, results }
}

/** A boost that answers only when the test resolves or rejects its promise. */
function fakeBooster() {
  const pending: Array<{ resolve: (image: ImageBitmap) => void; reject: (error: unknown) => void }> = []
  const boost = vi.fn((_video: HTMLVideoElement) => new Promise<ImageBitmap>((resolve, reject) => pending.push({ resolve, reject })))
  const booster: FrameBooster = { boost }
  return { booster, boost, pending }
}

const bitmap = () => ({ width: 640, height: 360, close: vi.fn() })
/** Lets promise callbacks run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  vi.stubGlobal('HTMLMediaElement', { HAVE_CURRENT_DATA })
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextRepaint++
    repaints.set(id, callback)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => repaints.delete(id))
})

afterEach(() => {
  repaints.clear()
  vi.unstubAllGlobals()
})

const asVideo = (video: object) => video as HTMLVideoElement

describe('startTrackingLoop with per-frame callbacks', () => {
  it('analyses each new camera frame once, with the times the browser gives', () => {
    const video = new FakeVideo()
    const { tracker, detect } = fakeTracker()
    const cb = callbacks()
    startTrackingLoop(asVideo(video), tracker, cb)
    expect(detect).not.toHaveBeenCalled()

    video.frame({ captureTime: 1000, presentedFrames: 7 })
    expect(detect).toHaveBeenCalledTimes(1)
    expect(detect.mock.calls[0][0]).toBe(video)
    const { timing, boosted } = cb.results[0]
    expect(timing).toMatchObject({ captureTime: 1000, presentedFrames: 7, boostMs: null })
    expect(timing.detectMs).toBeGreaterThanOrEqual(0)
    expect(boosted).toBeNull()
    // The frame's start time is the timestamp MediaPipe gets.
    expect(detect.mock.calls[0][1]).toBe(timing.startedAt)

    video.frame()
    video.frame()
    expect(detect).toHaveBeenCalledTimes(3)
    expect(cb.results[2].timing).toMatchObject({ captureTime: null, presentedFrames: null })
    expect(video.waiting).toBe(1)
  })

  it('waits until the video has a picture', () => {
    const video = new FakeVideo()
    const { tracker, detect } = fakeTracker()
    startTrackingLoop(asVideo(video), tracker, callbacks())
    video.readyState = 1
    video.frame()
    video.readyState = 4
    video.videoWidth = 0
    video.frame()
    expect(detect).not.toHaveBeenCalled()
    // It keeps waiting for frames rather than giving up.
    expect(video.waiting).toBe(1)
    video.videoWidth = 640
    video.frame()
    expect(detect).toHaveBeenCalledTimes(1)
  })

  it('stops asking for frames when stopped, and ignores one already on its way', () => {
    const video = new FakeVideo()
    const { tracker, detect } = fakeTracker()
    const late = vi.fn<VideoFrameRequestCallback>()
    const stop = startTrackingLoop(asVideo(video), tracker, callbacks())
    // Keep the loop's callback, as a browser might call it just after the cancel.
    const original = video.requestVideoFrameCallback.bind(video)
    let kept: VideoFrameRequestCallback = late
    video.requestVideoFrameCallback = (callback) => {
      kept = callback
      return original(callback)
    }
    video.frame()
    stop()
    expect(video.waiting).toBe(0)
    kept(performance.now(), {} as VideoFrameCallbackMetadata)
    expect(detect).toHaveBeenCalledTimes(1)
    expect(video.waiting).toBe(0)
  })

  it('stops and reports once when detection throws', () => {
    const video = new FakeVideo()
    const { tracker, detect } = fakeTracker()
    const failure = new Error('GPU lost')
    detect.mockImplementation(() => {
      throw failure
    })
    const cb = callbacks()
    startTrackingLoop(asVideo(video), tracker, cb)
    video.frame()
    expect(cb.onError).toHaveBeenCalledTimes(1)
    expect(cb.onError).toHaveBeenCalledWith(failure)
    expect(cb.onResult).not.toHaveBeenCalled()
    expect(video.waiting).toBe(0)
  })

  it('stops and reports once when drawing the result throws', () => {
    const video = new FakeVideo()
    const { tracker } = fakeTracker()
    const cb = callbacks()
    cb.onResult.mockImplementation(() => {
      throw new Error('canvas gone')
    })
    startTrackingLoop(asVideo(video), tracker, cb)
    video.frame()
    expect(cb.onError).toHaveBeenCalledTimes(1)
    expect(video.waiting).toBe(0)
  })
})

describe('startTrackingLoop without per-frame callbacks', () => {
  it('checks on every repaint and analyses only when the video has moved on', () => {
    const video = plainVideo()
    const { tracker, detect } = fakeTracker()
    const cb = callbacks()
    const stop = startTrackingLoop(asVideo(video), tracker, cb)
    // The first picture, at time 0, is analysed; repaints before the next one are not.
    repaint()
    repaint()
    repaint()
    expect(detect).toHaveBeenCalledTimes(1)
    video.currentTime = 0.033
    repaint()
    repaint()
    expect(detect).toHaveBeenCalledTimes(2)
    video.currentTime = 0.066
    repaint()
    expect(detect).toHaveBeenCalledTimes(3)
    expect(cb.results[0].timing).toMatchObject({ captureTime: null, presentedFrames: null })
    stop()
    expect(repaints.size).toBe(0)
  })
})

describe('startTrackingLoop with the low-light boost', () => {
  it('analyses the brighter copy of each frame and closes it afterwards', async () => {
    const video = new FakeVideo()
    const { tracker, detect } = fakeTracker()
    const { booster, boost, pending } = fakeBooster()
    const image = bitmap()
    const cb = callbacks()
    cb.onResult.mockImplementation((_r, _t, boosted) => {
      // Still open while the result is used.
      expect(boosted).toBe(image)
      expect(image.close).not.toHaveBeenCalled()
    })
    startTrackingLoop(asVideo(video), tracker, cb, () => booster)
    video.frame()
    expect(boost).toHaveBeenCalledWith(video)
    expect(detect).not.toHaveBeenCalled()

    pending[0].resolve(image as unknown as ImageBitmap)
    await settle()
    expect(detect).toHaveBeenCalledTimes(1)
    expect(detect.mock.calls[0][0]).toBe(image)
    const timing = cb.onResult.mock.calls[0][1]
    expect(timing.boostMs).toBeGreaterThanOrEqual(0)
    expect(image.close).toHaveBeenCalledTimes(1)
  })

  it('skips frames that arrive while the boost is busy, so nothing queues up', async () => {
    const video = new FakeVideo()
    const { tracker, detect } = fakeTracker()
    const { booster, boost, pending } = fakeBooster()
    startTrackingLoop(asVideo(video), tracker, callbacks(), () => booster)
    video.frame()
    video.frame()
    video.frame()
    expect(boost).toHaveBeenCalledTimes(1)
    pending[0].resolve(bitmap() as unknown as ImageBitmap)
    await settle()
    expect(detect).toHaveBeenCalledTimes(1)
    video.frame()
    expect(boost).toHaveBeenCalledTimes(2)
  })

  it('analyses the plain frame when the boost fails', async () => {
    const video = new FakeVideo()
    const { tracker, detect } = fakeTracker()
    const { booster, pending } = fakeBooster()
    const cb = callbacks()
    startTrackingLoop(asVideo(video), tracker, cb, () => booster)
    video.frame()
    pending[0].reject(new Error('worker stopped'))
    await settle()
    expect(detect).toHaveBeenCalledTimes(1)
    expect(detect.mock.calls[0][0]).toBe(video)
    expect(cb.results[0]).toMatchObject({ boosted: null, timing: { boostMs: null } })
    expect(cb.onError).not.toHaveBeenCalled()
  })

  it('closes a brighter copy that comes back after the loop stopped, without analysing it', async () => {
    const video = new FakeVideo()
    const { tracker, detect } = fakeTracker()
    const { booster, pending } = fakeBooster()
    const stop = startTrackingLoop(asVideo(video), tracker, callbacks(), () => booster)
    video.frame()
    stop()
    const image = bitmap()
    pending[0].resolve(image as unknown as ImageBitmap)
    await settle()
    expect(detect).not.toHaveBeenCalled()
    expect(image.close).toHaveBeenCalledTimes(1)
  })

  it('asks for the boost on every frame, so it can be switched on and off while tracking runs', async () => {
    const video = new FakeVideo()
    const { tracker, detect } = fakeTracker()
    const { booster, boost, pending } = fakeBooster()
    let on = false
    startTrackingLoop(asVideo(video), tracker, callbacks(), () => (on ? booster : null))
    video.frame()
    expect(detect.mock.calls[0][0]).toBe(video)
    on = true
    video.frame()
    expect(boost).toHaveBeenCalledTimes(1)
    pending[0].resolve(bitmap() as unknown as ImageBitmap)
    await settle()
    on = false
    video.frame()
    expect(detect).toHaveBeenCalledTimes(3)
    expect(detect.mock.calls[2][0]).toBe(video)
  })
})
