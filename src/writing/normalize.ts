// Draws the letter being written the way the model learned to see letters:
// white lines on black in a 28 x 28 picture, the letter's longer side filling
// 20 pixels, centred. ml/train.py prepares its training data with the same
// rules, so a letter written in the air looks like the ones the model knows.

import { writingConfig } from '../config/drawair.config.ts'
import type { InkPoint, Stroke } from '../drawing/document.ts'
import { drawStroke } from '../drawing/renderStrokes.ts'
import type { Size, ViewTransform } from '../mapping/viewMapping.ts'

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** Model pixels per artboard pixel, and the shift that centres the letter. */
export interface Placement {
  scale: number
  dx: number
  dy: number
}

export interface LetterOptions {
  frame: number
  box: number
  lineWidth: number
}

const DEFAULTS: LetterOptions = {
  frame: writingConfig.modelFrame,
  box: writingConfig.modelBox,
  lineWidth: writingConfig.modelLineWidth,
}

/** The smallest box around every point, or null without points. */
export function boundsOf(strokes: ReadonlyArray<{ points: readonly InkPoint[] }>): Bounds | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const stroke of strokes) {
    for (const p of stroke.points) {
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x)
      maxY = Math.max(maxY, p.y)
    }
  }
  return Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null
}

/** The letter's size: its longer side, in artboard pixels. */
export function extentOf(bounds: Bounds): number {
  return Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY)
}

/**
 * Scales the letter so its ink, line width included, spans `box` pixels on
 * its longer side, and centres it in the frame.
 */
export function placeLetter(bounds: Bounds, options: LetterOptions = DEFAULTS): Placement {
  const extent = extentOf(bounds)
  const scale = extent > 0 ? (options.box - options.lineWidth) / extent : 1
  const cx = (bounds.minX + bounds.maxX) / 2
  const cy = (bounds.minY + bounds.maxY) / 2
  return { scale, dx: options.frame / 2 - cx * scale, dy: options.frame / 2 - cy * scale }
}

/**
 * Draws the strokes into a frame-sized canvas for the model. Returns false
 * when there is nothing to draw.
 */
export function drawLetter(
  ctx: CanvasRenderingContext2D,
  strokes: readonly Stroke[],
  artboard: Size,
  options: LetterOptions = DEFAULTS,
): boolean {
  const bounds = boundsOf(strokes)
  if (!bounds) return false
  const { scale, dx, dy } = placeLetter(bounds, options)
  // drawStroke maps artboard points through a view transform; this one puts
  // the letter in the model's frame.
  const t: ViewTransform = {
    drawnWidth: artboard.width * scale,
    drawnHeight: artboard.height * scale,
    offsetX: dx,
    offsetY: dy,
    mirrored: false,
  }
  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, options.frame, options.frame)
  ctx.restore()
  for (const stroke of strokes) {
    if (stroke.tool !== 'brush') continue
    drawStroke(ctx, { ...stroke, color: '#fff', width: options.lineWidth / scale }, artboard, t)
  }
  return true
}
