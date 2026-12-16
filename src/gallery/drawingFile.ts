// Saving the workspace's drawing to the gallery, opening one from it, and
// exporting drawings and text as files. Shared by the workspace, the gallery
// and the fist's Save command.

import { isBlank, type InkDocument } from '../drawing/document.ts'
import { downloadFile, drawingToPng, exportFileName } from '../drawing/exportImage.ts'
import { hasUnsavedChanges, useInk } from '../drawing/inkStore.ts'
import { type ExportBackground, useSettings } from '../state/settingsStore.ts'
import { getArtwork, putArtwork } from '../storage/database.ts'
import { showToast } from '../ui/toastStore.ts'

export type SaveOutcome = 'created' | 'updated' | 'unchanged' | 'blank' | 'error'

let saving: Promise<SaveOutcome> | null = null

/**
 * Saves the workspace's drawing to the gallery: as a new artwork, or over the
 * one it was saved as or opened from. A save already running is reused.
 */
export function saveDrawing(): Promise<SaveOutcome> {
  saving ??= save().finally(() => {
    saving = null
  })
  return saving
}

async function save(): Promise<SaveOutcome> {
  const ink = useInk.getState()
  const doc = ink.history.present
  if (isBlank(doc) || !doc.artboard) return 'blank'
  if (!hasUnsavedChanges(ink)) return 'unchanged'
  const settings = useSettings.getState()
  const now = Date.now()
  const id = ink.artworkId ?? crypto.randomUUID()
  try {
    const existing = ink.artworkId ? await getArtwork(ink.artworkId) : null
    await putArtwork({
      id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      doc,
      background: settings.cameraPicture ? 'dark' : settings.plainBackground,
    })
  } catch (error) {
    console.warn('DrawAir: the drawing could not be saved to the gallery.', error)
    return 'error'
  }
  // Lines drawn while saving are not in the gallery yet, so they still count as unsaved.
  useInk.getState().markSaved(id, doc)
  return ink.artworkId ? 'updated' : 'created'
}

/** Saves, and says how it went. Returns true once the drawing is in the gallery. */
export async function saveDrawingAndTell(): Promise<boolean> {
  const outcome = await saveDrawing()
  if (outcome === 'created') {
    showToast('Saved to your gallery.', { action: { label: 'Gallery', icon: 'gallery', href: '#/gallery' } })
  } else if (outcome === 'updated') {
    showToast('Changes saved to your gallery.', { action: { label: 'Gallery', icon: 'gallery', href: '#/gallery' } })
  } else if (outcome === 'error') {
    showToast('The drawing could not be saved. This browser may be out of space, or blocking storage.', {
      tone: 'error',
    })
  }
  return outcome === 'created' || outcome === 'updated' || outcome === 'unchanged'
}

/** Downloads a drawing as a PNG with the chosen background, which is remembered. */
export async function exportDrawing(doc: InkDocument, background: ExportBackground): Promise<void> {
  useSettings.getState().setExportBackground(background)
  try {
    const png = await drawingToPng(doc, background)
    downloadFile(png, exportFileName('drawing', new Date()))
  } catch (error) {
    console.warn('DrawAir: the PNG could not be made.', error)
    showToast('The PNG could not be made in this browser.', { tone: 'error' })
  }
}

/** Downloads the typed text as a plain text file. */
export function downloadText(text: string): void {
  downloadFile(new Blob([text], { type: 'text/plain;charset=utf-8' }), exportFileName('text', new Date()))
}
