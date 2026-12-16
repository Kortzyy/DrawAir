// PNG export. A drawing is data, so it is redrawn at the export size rather
// than copied from the screen: lines stay sharp, and the whole artboard is
// included even where the window cut it off.

import { exportConfig } from '../config/drawair.config.ts'
import type { Size } from '../mapping/viewMapping.ts'
import type { ExportBackground } from '../state/settingsStore.ts'
import type { InkDocument } from './document.ts'
import { drawDocument } from './renderStrokes.ts'

/** The drawing's shape, with its longer side `longSide` pixels long. */
export function exportSize(artboard: Size, longSide: number = exportConfig.longSidePx): Size {
  const scale = longSide / Math.max(artboard.width, artboard.height)
  return {
    width: Math.max(1, Math.round(artboard.width * scale)),
    height: Math.max(1, Math.round(artboard.height * scale)),
  }
}

/** The color behind the drawing, or null for none. */
export function backgroundColor(background: ExportBackground): string | null {
  if (background === 'white') return exportConfig.white
  if (background === 'dark') return exportConfig.dark
  return null
}

/**
 * Draws a drawing into a canvas that is already `size` pixels, over a
 * background color or none. The ink goes down first and the background behind
 * it, so the eraser only ever removes ink.
 */
export function paintDrawing(
  ctx: CanvasRenderingContext2D,
  doc: InkDocument,
  size: Size,
  background: ExportBackground,
): void {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, size.width, size.height)
  drawDocument(ctx, doc, size)
  const color = backgroundColor(background)
  if (color) {
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = color
    ctx.fillRect(0, 0, size.width, size.height)
  }
  ctx.restore()
}

/** The drawing as a PNG file. */
export function drawingToPng(doc: InkDocument, background: ExportBackground): Promise<Blob> {
  if (!doc.artboard) return Promise.reject(new Error('There is nothing to export.'))
  const size = exportSize(doc.artboard)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('This browser cannot draw on a canvas.'))
  paintDrawing(ctx, doc, size, background)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The PNG could not be made.'))), 'image/png')
  })
}

/** A file name such as drawair-2026-12-15-115734.png, in local time. */
export function exportFileName(kind: 'drawing' | 'text', date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  return kind === 'drawing' ? `drawair-${day}-${time}.png` : `drawair-text-${day}-${time}.txt`
}

/** Hands a file to the browser's downloads. */
export function downloadFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
  // Give the download time to start before the file's address is released.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
