// Draws the tracked hands over the camera view: bones, joints, a ring on the
// index fingertip and a Left/Right label.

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
} as const

export function drawHands(
  ctx: CanvasRenderingContext2D,
  hands: readonly TrackedHand[],
  transform: ViewTransform,
  view: Size,
): void {
  ctx.clearRect(0, 0, view.width, view.height)
  for (const hand of hands) {
    const points = hand.landmarks.map((l) => mapPoint(transform, l.x, l.y))
    drawSkeleton(ctx, points)
    drawFingertip(ctx, points[Landmark.INDEX_TIP])
    if (hand.side) drawLabel(ctx, points[Landmark.WRIST], hand.side, view)
  }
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
