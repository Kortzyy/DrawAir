// Draws strokes onto a canvas. Points are in artboard pixels; the artboard
// is fitted to the view like the camera picture (cover), so lines stay where
// they were drawn over the video when the window changes size.

import { coverTransform, mapPoint, type Point, type Size, type ViewTransform } from '../mapping/viewMapping.ts'
import type { InkDocument, Stroke } from './document.ts'

/** The transform from an artboard to the view. Strokes are stored already mirrored. */
export function artboardTransform(artboard: Size, view: Size): ViewTransform {
  return coverTransform(artboard, view, false)
}

export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, artboard: Size, t: ViewTransform): void {
  const count = stroke.points.length
  if (count === 0 || artboard.width <= 0 || artboard.height <= 0) return
  const at = (i: number): Point =>
    mapPoint(t, stroke.points[i].x / artboard.width, stroke.points[i].y / artboard.height)
  const width = Math.max(1, (stroke.width * t.drawnWidth) / artboard.width)

  ctx.save()
  // The eraser cuts through the ink to show what is underneath.
  ctx.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over'
  ctx.strokeStyle = stroke.tool === 'eraser' ? '#000' : stroke.color
  ctx.fillStyle = ctx.strokeStyle
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  const first = at(0)
  if (count === 1) {
    ctx.arc(first.x, first.y, width / 2, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.moveTo(first.x, first.y)
    // Curves through the midpoints between samples give a smooth line even
    // when the camera delivers few frames per second.
    for (let i = 1; i < count - 1; i++) {
      const p = at(i)
      const next = at(i + 1)
      ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) / 2, (p.y + next.y) / 2)
    }
    const last = at(count - 1)
    ctx.lineTo(last.x, last.y)
    ctx.stroke()
  }
  ctx.restore()
}

export function drawDocument(ctx: CanvasRenderingContext2D, doc: InkDocument, view: Size): void {
  if (!doc.artboard) return
  const t = artboardTransform(doc.artboard, view)
  for (const stroke of doc.strokes) drawStroke(ctx, stroke, doc.artboard, t)
}
