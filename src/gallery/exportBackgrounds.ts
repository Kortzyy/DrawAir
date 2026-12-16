import type { ExportBackground } from '../state/settingsStore.ts'

/** The backgrounds a PNG can be downloaded with, as offered in the workspace and the gallery. */
export const EXPORT_BACKGROUNDS: ReadonlyArray<{ id: ExportBackground; name: string; hint: string }> = [
  { id: 'transparent', name: 'Transparent', hint: 'Only the lines, to place over anything' },
  { id: 'white', name: 'White', hint: 'Like paper' },
  { id: 'dark', name: 'Dark', hint: 'Like DrawAir' },
]
