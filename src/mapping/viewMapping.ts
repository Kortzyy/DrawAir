// Converts MediaPipe's normalized landmark coordinates (0..1 across the
// camera frame) into pixel positions on the screen.
//
// The video fills its stage like CSS `object-fit: cover`: it is scaled until
// it covers the whole stage, centered, and the overflow is cropped. When the
// view is mirrored, the frame is flipped horizontally around its center.

export interface Size {
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

export interface ViewTransform {
  /** Width and height of the scaled video, before cropping. */
  drawnWidth: number
  drawnHeight: number
  /** Top-left corner of the scaled video relative to the view (can be negative). */
  offsetX: number
  offsetY: number
  mirrored: boolean
}

export function coverTransform(source: Size, view: Size, mirrored: boolean): ViewTransform {
  if (source.width <= 0 || source.height <= 0) {
    return { drawnWidth: view.width, drawnHeight: view.height, offsetX: 0, offsetY: 0, mirrored }
  }
  const scale = Math.max(view.width / source.width, view.height / source.height)
  const drawnWidth = source.width * scale
  const drawnHeight = source.height * scale
  return {
    drawnWidth,
    drawnHeight,
    offsetX: (view.width - drawnWidth) / 2,
    offsetY: (view.height - drawnHeight) / 2,
    mirrored,
  }
}

/** Maps a normalized point (0..1 in the camera frame) to view pixels. */
export function mapPoint(t: ViewTransform, nx: number, ny: number): Point {
  const x = t.mirrored ? 1 - nx : nx
  return {
    x: t.offsetX + x * t.drawnWidth,
    y: t.offsetY + ny * t.drawnHeight,
  }
}

/** The inverse of mapPoint: view pixels back to a normalized point (0..1). */
export function unmapPoint(t: ViewTransform, x: number, y: number): Point {
  const nx = t.drawnWidth > 0 ? (x - t.offsetX) / t.drawnWidth : 0
  const ny = t.drawnHeight > 0 ? (y - t.offsetY) / t.drawnHeight : 0
  return { x: t.mirrored ? 1 - nx : nx, y: ny }
}
