// A stand-in for a canvas's 2D drawing context, for the unit tests, which run
// without a browser. It records every drawing call with the style in force at
// that moment, so a test can check what would have been drawn and how. Only
// the tests import it.

export interface DrawStyle {
  fillStyle: string
  strokeStyle: string
  lineWidth: number
  lineCap: string
  lineJoin: string
  globalCompositeOperation: string
}

export interface DrawCall {
  name: string
  args: readonly unknown[]
  style: DrawStyle
}

export interface RecordingContext {
  /** Pass this where a CanvasRenderingContext2D is expected. */
  ctx: CanvasRenderingContext2D
  calls: DrawCall[]
  /** The recorded calls with one of these names. */
  named(...names: string[]): DrawCall[]
  /** What getImageData returns: a blank picture of the asked size. */
  readonly images: Array<{ width: number; height: number; data: Uint8ClampedArray }>
}

const DEFAULT_STYLE: DrawStyle = {
  fillStyle: '#000000',
  strokeStyle: '#000000',
  lineWidth: 1,
  lineCap: 'butt',
  lineJoin: 'miter',
  globalCompositeOperation: 'source-over',
}

export function recordingContext(): RecordingContext {
  const calls: DrawCall[] = []
  const images: RecordingContext['images'] = []
  let style: DrawStyle = { ...DEFAULT_STYLE }
  const saved: DrawStyle[] = []
  const record = (name: string) => (...args: unknown[]) => {
    calls.push({ name, args, style: { ...style } })
  }

  const target: Record<string, unknown> = {
    save: () => {
      saved.push({ ...style })
      calls.push({ name: 'save', args: [], style: { ...style } })
    },
    restore: () => {
      style = saved.pop() ?? style
      calls.push({ name: 'restore', args: [], style: { ...style } })
    },
    getImageData: (x: number, y: number, width: number, height: number) => {
      calls.push({ name: 'getImageData', args: [x, y, width, height], style: { ...style } })
      const image = { width, height, data: new Uint8ClampedArray(width * height * 4) }
      images.push(image)
      return image
    },
  }
  for (const name of ['fillRect', 'clearRect', 'beginPath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'arc', 'fill', 'stroke', 'drawImage']) {
    target[name] = record(name)
  }
  for (const key of Object.keys(DEFAULT_STYLE) as Array<keyof DrawStyle>) {
    Object.defineProperty(target, key, {
      get: () => style[key],
      set: (value: never) => {
        style = { ...style, [key]: value }
      },
    })
  }

  return {
    ctx: target as unknown as CanvasRenderingContext2D,
    calls,
    named: (...names) => calls.filter((c) => names.includes(c.name)),
    images,
  }
}
