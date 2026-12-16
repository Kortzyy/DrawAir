// Keeps the workspace's drawing and typed text in this browser's storage:
// restored when DrawAir opens, and saved a moment after each change, so a
// reload or a closed tab loses nothing.

import { create } from 'zustand'
import { storageConfig } from '../config/drawair.config.ts'
import { hasUnsavedChanges, useInk } from '../drawing/inkStore.ts'
import { useWriting } from '../writing/writingStore.ts'
import { readDraft, readText, writeDraft, writeText } from './database.ts'
import { debounce } from './debounce.ts'

/** Whether saving in this browser works: 'loading' until the last visit's work is back. */
export type StorageStatus = 'loading' | 'ready' | 'unavailable'

export const useStorageStatus = create<{ status: StorageStatus }>()(() => ({ status: 'loading' }))

let started = false

/** Restores the last visit's work, then saves changes as they happen. Runs once. */
export function startAutosave(): void {
  if (started) return
  started = true
  void (async () => {
    try {
      const [draft, text] = await Promise.all([readDraft(), readText()])
      if (draft) useInk.getState().restore(draft)
      if (text) useWriting.getState().restoreText(text)
    } catch (error) {
      // Some browsers turn storage off, for example in private windows.
      console.warn('DrawAir: saving in this browser is not available.', error)
      useStorageStatus.setState({ status: 'unavailable' })
      return
    }
    useStorageStatus.setState({ status: 'ready' })
    watch()
  })()
}

function watch(): void {
  const saveDraft = debounce(() => {
    const { history, artworkId } = useInk.getState()
    const draft = { doc: history.present, artworkId, unsaved: hasUnsavedChanges(useInk.getState()) }
    writeDraft(draft).catch((error: unknown) => console.warn('DrawAir: the drawing could not be saved.', error))
  }, storageConfig.autosaveDelayMs)
  const saveText = debounce(() => {
    writeText(useWriting.getState().text).catch((error: unknown) =>
      console.warn('DrawAir: the text could not be saved.', error),
    )
  }, storageConfig.autosaveDelayMs)

  useInk.subscribe((state, before) => {
    if (state.history.present !== before.history.present || state.artworkId !== before.artworkId || state.saved !== before.saved) {
      saveDraft()
    }
  })
  useWriting.subscribe((state, before) => {
    if (state.text !== before.text) saveText()
  })

  // Leaving the page: save at once rather than after the delay.
  const flush = () => {
    saveDraft.flush()
    saveText.flush()
  }
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
}
