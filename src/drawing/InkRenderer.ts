// Keeps the ink canvas the size of the stage and shows the drawing on it.
//
// Finished strokes are drawn once into an off-screen copy. Each camera frame
// then only copies that image and draws the line in progress on top, so the
// cost per frame does not grow with the size of the drawing.

import { overlayConfig } from '../config/drawair.config.ts'
import type { Size } from '../mapping/viewMapping.ts'
import { EMPTY_DOCUMENT, type InkDocument, type Stroke } from './document.ts'
import { artboardTransform, drawDocument, drawStroke } from './renderStrokes.ts'

export class InkRenderer {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly finished: HTMLCanvasElement
  private readonly finishedCtx: CanvasRenderingContext2D
  private readonly observer: ResizeObserver
  private view: Size = { width: 0, height: 0 }
  private pixelRatio = 1
  private doc: InkDocument = EMPTY_DOCUMENT
  private active: { stroke: Stroke; artboard: Size; drawnPoints: number } | null = null

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')
    const finished = document.createElement('canvas')
    const finishedCtx = finished.getContext('2d')
    if (!ctx || !finishedCtx) throw new Error('This browser cannot draw on a canvas.')
    this.canvas = canvas
    this.ctx = ctx
    this.finished = finished
    this.finishedCtx = finishedCtx
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    this.resize()
  }

  /** Shows a new state of the drawing (after a stroke, undo, redo or clear). */
  setDocument(doc: InkDocument): void {
    if (doc === this.doc) return
    this.doc = doc
    this.renderFinished()
    this.present()
  }

  /** Shows the line being drawn, or none. Cheap to call every frame. */
  setActive(stroke: Stroke | null, artboard: Size | null): void {
    if (!stroke || !artboard) {
      if (this.active) {
        this.active = null
        this.present()
      }
      return
    }
    // The controller adds points to the same stroke; redraw only when it grew.
    if (this.active?.stroke === stroke && this.active.drawnPoints === stroke.points.length) return
    this.active = { stroke, artboard, drawnPoints: stroke.points.length }
    this.present()
  }

  dispose(): void {
    this.observer.disconnect()
    this.ctx.setTransform(1, 0, 0, 1, 0, 0)
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    this.finished.width = 0
    this.finished.height = 0
  }

  private renderFinished(): void {
    const ctx = this.finishedCtx
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.finished.width, this.finished.height)
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0)
    drawDocument(ctx, this.doc, this.view)
  }

  private present(): void {
    const ctx = this.ctx
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    if (this.doc.strokes.length > 0 && this.finished.width > 0 && this.finished.height > 0) {
      ctx.drawImage(this.finished, 0, 0)
    }
    if (this.active) {
      ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0)
      const { stroke, artboard } = this.active
      drawStroke(ctx, stroke, artboard, artboardTransform(artboard, this.view))
    }
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect()
    // A canvas leaving the page has no size; there is nothing to show then.
    if (rect.width === 0 || rect.height === 0) return
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, overlayConfig.maxPixelRatio)
    this.view = { width: rect.width, height: rect.height }
    const width = Math.round(rect.width * this.pixelRatio)
    const height = Math.round(rect.height * this.pixelRatio)
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width
      this.canvas.height = height
      this.finished.width = width
      this.finished.height = height
    }
    // Strokes are data, so a resize redraws them exactly at the new size.
    this.renderFinished()
    this.present()
  }
}
