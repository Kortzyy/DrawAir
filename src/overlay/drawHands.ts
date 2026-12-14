// Draws the tracked hands over the camera view: bones, joints and a
// Left/Right label, plus the pen: the cursor at the index fingertip in the
// color of its mode, the ring that fills while a button is pressed by
// pointing, and the ring that fills while a fist is held.

import type { PenOverlay } from '../interaction/airController.ts'
import { mapPoint, type Point, type Size, type ViewTransform } from '../mapping/viewMapping.ts'
import type { TrackedHand } from '../vision/hands.ts'
import { HAND_CONNECTIONS, Landmark } from '../vision/landmarks.ts'

export const overlayStyle = {
  // A dark outline under every line keeps the skeleton visible on light backgrounds.
  outline: 'rgba(10, 14, 39, 0.6)',
  bone: 'rgba(255, 255, 255, 0.9)',
  boneWidth: 2.5,
  outlineWidth: 5.5,
  joint: '#FFFFFF',
  jointRadius: 3.5,
  // The index fingertip is DrawAir's pen tip.
  tip: '#22D3EE',
  tipRadius: 11,
  tipWidth: 3,
  labelFont: '600 13px "DM Sans Variable", system-ui, sans-serif',
  labelBackground: 'rgba(10, 14, 39, 0.78)',
  labelBorder: 'rgba(255, 255, 255, 0.28)',
  labelText: '#FFFFFF',
  // The hand without the pen is drawn faintly.
  otherHandAlpha: 0.4,
  // Gesture mode colors, as in design/tokens.css.
  draw: '#22D3EE',
  select: '#A78BFA',
  pause: '#FBBF24',
  command: '#F87171',
  neutral: '#FFFFFF',
} as const

/**
 * @param pen the pen to draw, null when no hand holds it, or undefined to mark
 *   every index fingertip as in the plain tracking view
 */
export function drawHands(
  ctx: CanvasRenderingContext2D,
  hands: readonly TrackedHand[],
  transform: ViewTransform,
  view: Size,
  pen?: PenOverlay | null,
): void {
  ctx.clearRect(0, 0, view.width, view.height)
  const alphaOf = (i: number) => (pen && pen.handIndex !== i ? overlayStyle.otherHandAlpha : 1)
  const wrists = hands.map((hand, i) => {
    ctx.globalAlpha = alphaOf(i)
    const points = hand.landmarks.map((l) => mapPoint(transform, l.x, l.y))
    drawSkeleton(ctx, points)
    if (pen === undefined) drawFingertip(ctx, points[Landmark.INDEX_TIP])
    return points[Landmark.WRIST]
  })
  ctx.globalAlpha = 1
  if (pen) drawPen(ctx, pen)
  // Labels go on top, so the fist ring, which passes near the wrist, never hides them.
  hands.forEach((hand, i) => {
    ctx.globalAlpha = alphaOf(i)
    if (hand.side) drawLabel(ctx, wrists[i], hand.side, view)
  })
  ctx.globalAlpha = 1
}

function drawPen(ctx: CanvasRenderingContext2D, pen: PenOverlay): void {
  const { tip } = pen
  switch (pen.mode) {
    case 'draw':
      if (pen.tool === 'eraser') {
        ring(ctx, tip, Math.max(6, pen.inkRadius), overlayStyle.neutral, 2, [5, 4])
      } else {
        // A dot the size and color of the line, ringed so it shows on any ink.
        const r = Math.max(3, pen.inkRadius)
        ring(ctx, tip, r + 5, overlayStyle.draw, 2)
        ctx.beginPath()
        ctx.arc(tip.x, tip.y, r, 0, Math.PI * 2)
        ctx.fillStyle = pen.color
        ctx.fill()
      }
      break
    case 'select':
      ring(ctx, tip, 14, overlayStyle.select, 3)
      dot(ctx, tip, 3, overlayStyle.select)
      progressRing(ctx, tip, 22, pen.dwell, overlayStyle.select)
      break
    case 'pause':
      ring(ctx, tip, 11, overlayStyle.pause, 3)
      break
    case 'command':
      if (pen.fist) progressRing(ctx, pen.fist.center, pen.fist.radius, pen.fist.progress, overlayStyle.command, true)
      else ring(ctx, tip, 11, overlayStyle.command, 3)
      break
    default:
      ring(ctx, tip, 11, overlayStyle.neutral, 2)
  }
}

/** A circle with a dark outline, so it is visible on light and dark backgrounds. */
function ring(ctx: CanvasRenderingContext2D, c: Point, r: number, color: string, width: number, dash: number[] = []) {
  ctx.beginPath()
  ctx.arc(c.x, c.y, r, 0, Math.PI * 2)
  ctx.setLineDash([])
  ctx.lineWidth = width + 3
  ctx.strokeStyle = overlayStyle.outline
  ctx.stroke()
  ctx.setLineDash(dash)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
  ctx.setLineDash([])
}

function dot(ctx: CanvasRenderingContext2D, c: Point, r: number, color: string) {
  ctx.beginPath()
  ctx.arc(c.x, c.y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

/** A faint track with an arc filling clockwise from the top. */
function progressRing(
  ctx: CanvasRenderingContext2D,
  c: Point,
  r: number,
  progress: number,
  color: string,
  alwaysShowTrack = false,
) {
  if (progress <= 0 && !alwaysShowTrack) return
  ctx.save()
  ctx.globalAlpha = 0.35
  ring(ctx, c, r, color, 4)
  ctx.restore()
  if (progress <= 0) return
  const start = -Math.PI / 2
  ctx.beginPath()
  ctx.arc(c.x, c.y, r, start, start + Math.PI * 2 * Math.min(1, progress))
  ctx.lineCap = 'round'
  ctx.lineWidth = 9
  ctx.strokeStyle = overlayStyle.outline
  ctx.stroke()
  ctx.lineWidth = 6
  ctx.strokeStyle = color
  ctx.stroke()
}

function drawSkeleton(ctx: CanvasRenderingContext2D, points: readonly Point[]): void {
  const bones = new Path2D()
  for (const [from, to] of HAND_CONNECTIONS) {
    bones.moveTo(points[from].x, points[from].y)
    bones.lineTo(points[to].x, points[to].y)
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = overlayStyle.outline
  ctx.lineWidth = overlayStyle.outlineWidth
  ctx.stroke(bones)
  ctx.strokeStyle = overlayStyle.bone
  ctx.lineWidth = overlayStyle.boneWidth
  ctx.stroke(bones)

  const joints = new Path2D()
  for (const p of points) {
    joints.moveTo(p.x + overlayStyle.jointRadius, p.y)
    joints.arc(p.x, p.y, overlayStyle.jointRadius, 0, Math.PI * 2)
  }
  ctx.lineWidth = 2
  ctx.strokeStyle = overlayStyle.outline
  ctx.stroke(joints)
  ctx.fillStyle = overlayStyle.joint
  ctx.fill(joints)
}

function drawFingertip(ctx: CanvasRenderingContext2D, tip: Point): void {
  ctx.beginPath()
  ctx.arc(tip.x, tip.y, overlayStyle.tipRadius, 0, Math.PI * 2)
  ctx.lineWidth = overlayStyle.tipWidth + 3
  ctx.strokeStyle = overlayStyle.outline
  ctx.stroke()
  ctx.lineWidth = overlayStyle.tipWidth
  ctx.strokeStyle = overlayStyle.tip
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(tip.x, tip.y, 4, 0, Math.PI * 2)
  ctx.fillStyle = overlayStyle.tip
  ctx.fill()
}

function drawLabel(ctx: CanvasRenderingContext2D, wrist: Point, side: string, view: Size): void {
  const text = side
  ctx.font = overlayStyle.labelFont
  const width = ctx.measureText(text).width + 20
  const height = 24
  // Below the wrist, kept inside the view.
  const x = clamp(wrist.x - width / 2, 8, view.width - width - 8)
  const y = clamp(wrist.y + 16, 8, view.height - height - 8)
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, height / 2)
  ctx.fillStyle = overlayStyle.labelBackground
  ctx.fill()
  ctx.lineWidth = 1
  ctx.strokeStyle = overlayStyle.labelBorder
  ctx.stroke()
  ctx.fillStyle = overlayStyle.labelText
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + width / 2, y + height / 2 + 0.5)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}
