// The low-light boost's worker: it brightens camera frames so that hands in a
// dark room stand out for MediaPipe. Each frame is brightened as a whole, like
// a camera's auto exposure, and then where it is still dark, by as much as
// OpenCV's CLAHE (contrast-limited adaptive histogram equalization) would
// raise its brightness. Red, green and blue get the same gain, so colours keep
// their saturation (see gain.ts).
//
// OpenCV.js creates its function bindings with `new Function`, which DrawAir's
// page does not allow. This worker has its own, separate security policy that
// does (see vercel.json). It sees nothing but the frames it is sent, and it
// sends them back.

import { applyGains, exposureGain } from './gain.ts'

interface InitMessage {
  type: 'init'
  opencvUrl: string
  exposureTarget: number
  maxGain: number
  clipLimit: number
  tiles: number
}

interface FrameMessage {
  type: 'frame'
  id: number
  image: ImageBitmap
}

/** The parts of OpenCV.js used here. */
interface Mat {
  data: Uint8Array
  convertTo(dst: Mat, type: number, alpha: number, beta: number): void
  delete(): void
}
interface Size {
  delete?(): void
}
interface OpenCV {
  Mat: new (rows?: number, cols?: number, type?: number) => Mat
  Size: new (width: number, height: number) => Size
  CLAHE: new (clipLimit: number, tileGridSize: Size) => { apply(src: Mat, dst: Mat): void }
  cvtColor(src: Mat, dst: Mat, code: number): void
  GaussianBlur(src: Mat, dst: Mat, size: Size, sigmaX: number): void
  CV_8UC4: number
  COLOR_RGBA2GRAY: number
}

interface WorkerScope {
  onmessage: ((event: MessageEvent<InitMessage | FrameMessage>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
  importScripts(...urls: string[]): void
  cv?: unknown
}

const scope = self as unknown as WorkerScope

interface Settings {
  cv: OpenCV
  clahe: InstanceType<OpenCV['CLAHE']>
  blur: Size
  exposureTarget: number
  maxGain: number
}

interface Pipeline {
  width: number
  height: number
  canvas: OffscreenCanvas
  ctx: OffscreenCanvasRenderingContext2D
  rgba: Mat
  brightness: Mat
  lifted: Mat
  equalized: Mat
}

let settings: Settings | null = null
let pipeline: Pipeline | null = null
const counts = new Uint32Array(256)

scope.onmessage = (event) => {
  const message = event.data
  if (message.type === 'init') void init(message)
  else if (message.type === 'frame') boost(message)
}

async function init({ opencvUrl, exposureTarget, maxGain, clipLimit, tiles }: InitMessage): Promise<void> {
  try {
    scope.importScripts(opencvUrl)
    // OpenCV.js sets `cv` to a promise of the ready module.
    const cv = (await Promise.resolve(scope.cv)) as OpenCV
    settings = {
      cv,
      clahe: new cv.CLAHE(clipLimit, new cv.Size(tiles, tiles)),
      // A slight blur, so that camera noise does not change the gain from one
      // pixel to the next.
      blur: new cv.Size(3, 3),
      exposureTarget,
      maxGain,
    }
    scope.postMessage({ type: 'ready' })
  } catch (error) {
    scope.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}

function boost({ id, image }: FrameMessage): void {
  try {
    if (!settings) throw new Error('OpenCV is not ready.')
    const { cv, clahe, blur, exposureTarget, maxGain } = settings
    const p = pipelineFor(cv, image.width, image.height)
    const started = performance.now()
    p.ctx.drawImage(image, 0, 0)
    image.close()
    const pixels = p.ctx.getImageData(0, 0, p.width, p.height)
    p.rgba.data.set(pixels.data)
    cv.cvtColor(p.rgba, p.brightness, cv.COLOR_RGBA2GRAY)
    cv.GaussianBlur(p.brightness, p.brightness, blur, 0)
    const exposure = exposureGain(p.brightness.data, exposureTarget, maxGain, counts)
    // convertTo stops at 255, as a camera would.
    p.brightness.convertTo(p.lifted, -1, exposure, 0)
    clahe.apply(p.lifted, p.equalized)
    applyGains(pixels.data, p.lifted.data, p.equalized.data, exposure, maxGain)
    p.ctx.putImageData(pixels, 0, 0)
    const boosted = p.canvas.transferToImageBitmap()
    scope.postMessage({ type: 'frame', id, image: boosted, ms: performance.now() - started }, [boosted])
  } catch (error) {
    image.close()
    scope.postMessage({ type: 'frame-error', id, message: error instanceof Error ? error.message : String(error) })
  }
}

/** The canvas and OpenCV buffers for one frame size, made once and reused. */
function pipelineFor(cv: OpenCV, width: number, height: number): Pipeline {
  if (pipeline && pipeline.width === width && pipeline.height === height) return pipeline
  if (pipeline) {
    pipeline.rgba.delete()
    pipeline.brightness.delete()
    pipeline.lifted.delete()
    pipeline.equalized.delete()
  }
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('This browser cannot draw in a worker.')
  pipeline = {
    width,
    height,
    canvas,
    ctx,
    rgba: new cv.Mat(height, width, cv.CV_8UC4),
    brightness: new cv.Mat(),
    lifted: new cv.Mat(),
    equalized: new cv.Mat(),
  }
  return pipeline
}
