import { afterEach, describe, expect, it, vi } from 'vitest'
import { trackingConfig } from '../config/drawair.config.ts'

// MediaPipe and WebGL need a browser, so stand-ins take their place: the test
// decides which graphics renderer the browser reports and whether the GPU or
// CPU version of the hand tracker can be built.
const mocks = vi.hoisted(() => ({
  forVisionTasks: vi.fn(async (path: string) => ({ path })),
  createFromOptions: vi.fn(),
  rendererName: vi.fn((): string | null => 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)'),
}))
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: mocks.forVisionTasks },
  HandLandmarker: { createFromOptions: mocks.createFromOptions },
}))
vi.mock('./gpuInfo.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./gpuInfo.ts')>()),
  webglRendererName: mocks.rendererName,
}))

const SWIFTSHADER = 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)'

function landmarker() {
  return {
    detectForVideo: vi.fn((_image: unknown, _timestamp: number) => ({ landmarks: [] })),
    setOptions: vi.fn(async (_options: object) => {}),
    close: vi.fn(),
  }
}

/** Builds a landmarker for the delegates listed, and fails for the others. */
function canBuild(...delegates: Array<'GPU' | 'CPU'>) {
  const built: Array<ReturnType<typeof landmarker>> = []
  mocks.createFromOptions.mockImplementation(async (_fileset: unknown, options: { baseOptions: { delegate: 'GPU' | 'CPU' } }) => {
    if (!delegates.includes(options.baseOptions.delegate)) throw new Error(`${options.baseOptions.delegate} unavailable`)
    const instance = landmarker()
    built.push(instance)
    return instance
  })
  return built
}

const delegatesTried = () =>
  mocks.createFromOptions.mock.calls.map(([, options]) => (options as { baseOptions: { delegate: string } }).baseOptions.delegate)

/** The tracker keeps what it has loaded, so each test starts from a fresh copy. */
async function load() {
  vi.resetModules()
  return import('./handTracker.ts')
}

afterEach(() => {
  mocks.createFromOptions.mockReset()
  mocks.forVisionTasks.mockClear()
  mocks.rendererName.mockReset()
  mocks.rendererName.mockReturnValue('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)')
  vi.restoreAllMocks()
})

describe('loadHandTracker', () => {
  it('uses a real graphics card, with the files DrawAir serves itself', async () => {
    canBuild('GPU', 'CPU')
    const { loadHandTracker, HAND_MODEL_PATH, MEDIAPIPE_WASM_PATH } = await load()
    const tracker = await loadHandTracker()
    expect(tracker).toMatchObject({ delegate: 'GPU', cpuReason: null })
    expect(MEDIAPIPE_WASM_PATH).toBe(`/mediapipe/${__MEDIAPIPE_VERSION__}`)
    expect(mocks.forVisionTasks).toHaveBeenCalledWith(MEDIAPIPE_WASM_PATH)
    expect(mocks.createFromOptions.mock.calls[0][1]).toEqual({
      baseOptions: { modelAssetPath: HAND_MODEL_PATH, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands: trackingConfig.numHands,
      minHandDetectionConfidence: trackingConfig.confidence.medium,
      minHandPresenceConfidence: trackingConfig.confidence.medium,
      minTrackingConfidence: trackingConfig.confidence.medium,
    })
    expect(HAND_MODEL_PATH).toBe('/models/hand_landmarker.task')
  })

  it('goes straight to the processor when the graphics are emulated in software', async () => {
    mocks.rendererName.mockReturnValue(SWIFTSHADER)
    canBuild('GPU', 'CPU')
    const { loadHandTracker } = await load()
    const tracker = await loadHandTracker('auto')
    expect(tracker.delegate).toBe('CPU')
    expect(tracker.cpuReason).toMatch(/no hardware graphics acceleration/)
    expect(delegatesTried()).toEqual(['CPU'])
  })

  it('falls back to the processor, and says why, when the graphics card cannot run it', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
    canBuild('CPU')
    const { loadHandTracker } = await load()
    const tracker = await loadHandTracker('auto')
    expect(tracker.delegate).toBe('CPU')
    expect(tracker.cpuReason).toMatch(/graphics card could not run hand tracking/)
    expect(delegatesTried()).toEqual(['GPU', 'CPU'])
    expect(warned).toHaveBeenCalledTimes(1)
  })

  it('uses exactly the delegate asked for, without falling back', async () => {
    canBuild('CPU')
    const { loadHandTracker } = await load()
    await expect(loadHandTracker('GPU')).rejects.toThrow('GPU unavailable')
    const cpu = await loadHandTracker('CPU')
    expect(cpu).toMatchObject({ delegate: 'CPU', cpuReason: null })
  })

  it('fails when neither the graphics card nor the processor can run it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    canBuild()
    const { loadHandTracker } = await load()
    await expect(loadHandTracker('auto')).rejects.toThrow('CPU unavailable')
  })

  it('shares one tracker per choice, and tries again after a failure', async () => {
    canBuild()
    const { loadHandTracker } = await load()
    await expect(loadHandTracker('CPU')).rejects.toThrow()
    const built = canBuild('CPU')
    const [a, b] = await Promise.all([loadHandTracker('CPU'), loadHandTracker('CPU')])
    expect(a).toBe(b)
    expect(built).toHaveLength(1)
  })
})

describe('HandTracker', () => {
  it('gives MediaPipe whole, strictly increasing timestamps', async () => {
    const built = canBuild('GPU')
    const { loadHandTracker } = await load()
    const tracker = await loadHandTracker()
    for (const t of [100.4, 100.4, 99, 133.6, 133.2, 500]) tracker.detect({} as HTMLVideoElement, t)
    expect(built[0].detectForVideo.mock.calls.map(([, t]) => t)).toEqual([100, 101, 102, 134, 135, 500])
  })

  it('sets all three confidences to the chosen sensitivity', async () => {
    const built = canBuild('GPU')
    const { loadHandTracker } = await load()
    await (await loadHandTracker()).setConfidence(trackingConfig.confidence.high)
    expect(built[0].setOptions).toHaveBeenCalledWith({
      minHandDetectionConfidence: trackingConfig.confidence.high,
      minHandPresenceConfidence: trackingConfig.confidence.high,
      minTrackingConfidence: trackingConfig.confidence.high,
    })
  })

  it('releases MediaPipe when closed, and the next load builds a new tracker', async () => {
    const built = canBuild('GPU')
    const { loadHandTracker } = await load()
    const first = await loadHandTracker()
    first.close()
    expect(built[0].close).toHaveBeenCalledTimes(1)
    const second = await loadHandTracker()
    expect(second).not.toBe(first)
    expect(built).toHaveLength(2)
  })

  it('does not forget a newer tracker when an old one is closed again', async () => {
    const built = canBuild('GPU')
    const { loadHandTracker } = await load()
    const first = await loadHandTracker()
    first.close()
    const second = await loadHandTracker()
    // Closing the old one a second time must not drop the one in use now,
    // nor release MediaPipe's memory twice.
    first.close()
    expect(await loadHandTracker()).toBe(second)
    expect(built).toHaveLength(2)
    expect(built[0].close).toHaveBeenCalledTimes(1)
  })
})
