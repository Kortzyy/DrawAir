// Keeps the overlay canvas the same size as the stage, at the screen's pixel
// density, and draws each frame's hands onto it.

import { overlayConfig } from '../config/drawair.config.ts'
import type { PenOverlay } from '../interaction/airController.ts'
import { coverTransform, type Size } from '../mapping/viewMapping.ts'
import type { TrackedHand } from '../vision/hands.ts'
import { drawHands } from './drawHands.ts'

export class OverlayRenderer {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly observer: ResizeObserver
  private view: Size = { width: 0, height: 0 }
  private pixelRatio = 1

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('This browser cannot draw on a canvas.')
    this.canvas = canvas
    this.ctx = ctx
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    this.resize()
  }

  /** The stage size in CSS pixels. */
  get viewSize(): Size {
    return this.view
  }

  render(hands: readonly TrackedHand[], source: Size, mirrored: boolean, pen?: PenOverlay | null): void {
    if (this.view.width === 0 || this.view.height === 0) return
    this.ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0)
    drawHands(this.ctx, hands, coverTransform(source, this.view, mirrored), this.view, pen)
  }

  clear(): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0)
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }

  dispose(): void {
    this.observer.disconnect()
    this.clear()
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect()
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, overlayConfig.maxPixelRatio)
    this.view = { width: rect.width, height: rect.height }
    const width = Math.round(rect.width * this.pixelRatio)
    const height = Math.round(rect.height * this.pixelRatio)
    if (this.canvas.width !== width || this.canvas.height !== height) {
      // Resizing a canvas clears it; the next frame draws the hands again.
      this.canvas.width = width
      this.canvas.height = height
    }
  }
}
