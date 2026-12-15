// User settings, saved in this browser's localStorage. Nothing leaves the device.

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { inkConfig } from '../config/drawair.config.ts'
import type { HandSide } from '../vision/handedness.ts'
import { type Charset, isCharset } from '../writing/charset.ts'

export type BrushSize = (typeof inkConfig.sizes)[number]['id']

/** Draw pictures, or write letters and digits that become typed text. */
export type WorkspaceMode = 'draw' | 'write'

export function isWorkspaceMode(value: unknown): value is WorkspaceMode {
  return value === 'draw' || value === 'write'
}

interface SettingsState {
  /** Show the camera like a mirror. Only the display flips; tracking is unaffected. */
  mirrored: boolean
  /** The camera chosen last time, or null for the browser's default front camera. */
  cameraId: string | null
  /** The hand that draws when both are in view. */
  penHand: HandSide
  /** Ink color, one of inkConfig.colors. */
  inkColor: string
  brushSize: BrushSize
  mode: WorkspaceMode
  /** What Air Writing types: capital letters, small letters or digits. */
  charset: Charset
  /** Whether the performance numbers are shown in full. */
  statsOpen: boolean
  setMirrored: (mirrored: boolean) => void
  setCameraId: (cameraId: string | null) => void
  setPenHand: (penHand: HandSide) => void
  setInkColor: (inkColor: string) => void
  setBrushSize: (brushSize: BrushSize) => void
  setMode: (mode: WorkspaceMode) => void
  setCharset: (charset: Charset) => void
  setStatsOpen: (statsOpen: boolean) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      mirrored: true,
      cameraId: null,
      penHand: 'Right',
      inkColor: inkConfig.defaultColor,
      brushSize: inkConfig.defaultSize,
      mode: 'draw',
      charset: 'upper',
      statsOpen: false,
      setMirrored: (mirrored) => set({ mirrored }),
      setCameraId: (cameraId) => set({ cameraId }),
      setPenHand: (penHand) => set({ penHand }),
      setInkColor: (inkColor) => set({ inkColor }),
      setBrushSize: (brushSize) => set({ brushSize }),
      setMode: (mode) => set({ mode }),
      setCharset: (charset) => set({ charset }),
      setStatsOpen: (statsOpen) => set({ statsOpen }),
    }),
    {
      name: 'drawair.settings',
      // Version 1 saved only mirrored and cameraId. Settings added since start
      // at their defaults, so no migration is needed.
      version: 1,
      partialize: ({ mirrored, cameraId, penHand, inkColor, brushSize, mode, charset, statsOpen }) => ({
        mirrored,
        cameraId,
        penHand,
        inkColor,
        brushSize,
        mode,
        charset,
        statsOpen,
      }),
      // Ignore saved values this version does not offer.
      merge: (saved, current) => ({ ...current, ...sanitize(saved) }),
    },
  ),
)

/** Keeps the saved values this version understands. Exported for tests. */
export function sanitize(saved: unknown): Partial<SettingsState> {
  if (typeof saved !== 'object' || saved === null) return {}
  const s = saved as Record<string, unknown>
  const out: Partial<SettingsState> = {}
  if (typeof s.mirrored === 'boolean') out.mirrored = s.mirrored
  if (typeof s.cameraId === 'string' || s.cameraId === null) out.cameraId = s.cameraId as string | null
  if (s.penHand === 'Left' || s.penHand === 'Right') out.penHand = s.penHand
  if (inkConfig.colors.some((c) => c.value === s.inkColor)) out.inkColor = s.inkColor as string
  if (inkConfig.sizes.some((size) => size.id === s.brushSize)) out.brushSize = s.brushSize as BrushSize
  if (isWorkspaceMode(s.mode)) out.mode = s.mode
  if (isCharset(s.charset)) out.charset = s.charset
  if (typeof s.statsOpen === 'boolean') out.statsOpen = s.statsOpen
  return out
}

/** Line width of a brush size, as a share of the drawing's height. */
export function sizeShare(size: BrushSize): number {
  return inkConfig.sizes.find((s) => s.id === size)?.share ?? inkConfig.sizes[1].share
}
