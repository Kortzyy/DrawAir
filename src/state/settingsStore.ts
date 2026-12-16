// User settings, saved in this browser's localStorage. Nothing leaves the device.

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { inkConfig } from '../config/drawair.config.ts'
import type { HandSide } from '../vision/handedness.ts'
import { type Charset, isCharset } from '../writing/charset.ts'

export type BrushSize = (typeof inkConfig.sizes)[number]['id']

/** Draw pictures, or write letters and digits that become typed text. */
export type WorkspaceMode = 'draw' | 'write'

/** A setting with three steps, such as hand detection sensitivity. */
export type Level = 'low' | 'medium' | 'high'
/** How long something takes, such as pressing a button by pointing. */
export type Duration = 'short' | 'medium' | 'long'
/** What a held fist does in Draw mode. */
export type FistAction = 'clear' | 'undo' | 'save' | 'none'
/** Behind the drawing when the camera picture is hidden. */
export type PlainBackground = 'dark' | 'white'
/** Behind the drawing in an exported PNG. */
export type ExportBackground = 'transparent' | 'white' | 'dark'

export function isWorkspaceMode(value: unknown): value is WorkspaceMode {
  return value === 'draw' || value === 'write'
}

const LEVELS: readonly unknown[] = ['low', 'medium', 'high']
const DURATIONS: readonly unknown[] = ['short', 'medium', 'long']
const FIST_ACTIONS: readonly unknown[] = ['clear', 'undo', 'save', 'none']
const PLAIN_BACKGROUNDS: readonly unknown[] = ['dark', 'white']
const EXPORT_BACKGROUNDS: readonly unknown[] = ['transparent', 'white', 'dark']

export interface SettingsValues {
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
  /** Show the camera picture behind the drawing. Tracking runs either way. */
  cameraPicture: boolean
  /** The background when the camera picture is hidden. */
  plainBackground: PlainBackground
  /** The background of exported PNGs. */
  exportBackground: ExportBackground
  /** How readily MediaPipe reports a hand (trackingConfig.confidence). */
  sensitivity: Level
  /** How strongly the fingertip is smoothed (smoothingConfig). */
  smoothing: Level
  /** How long the pointer rests on a button to press it (dwellConfig.pressMs). */
  pressTime: Duration
  /** What a held fist does in Draw mode. */
  fistAction: FistAction
  /** How long the pen stays up before a written letter is read (writingConfig.letterPauseMs). */
  letterPause: Duration
  /** Brighten and even out dark camera pictures with OpenCV before tracking. */
  lowLightBoost: boolean
  /** True once the hand tutorial has been finished or skipped. */
  tutorialSeen: boolean
}

interface SettingsState extends SettingsValues {
  setMirrored: (mirrored: boolean) => void
  setCameraId: (cameraId: string | null) => void
  setPenHand: (penHand: HandSide) => void
  setInkColor: (inkColor: string) => void
  setBrushSize: (brushSize: BrushSize) => void
  setMode: (mode: WorkspaceMode) => void
  setCharset: (charset: Charset) => void
  setStatsOpen: (statsOpen: boolean) => void
  setCameraPicture: (cameraPicture: boolean) => void
  setPlainBackground: (plainBackground: PlainBackground) => void
  setExportBackground: (exportBackground: ExportBackground) => void
  setSensitivity: (sensitivity: Level) => void
  setSmoothing: (smoothing: Level) => void
  setPressTime: (pressTime: Duration) => void
  setFistAction: (fistAction: FistAction) => void
  setLetterPause: (letterPause: Duration) => void
  setLowLightBoost: (lowLightBoost: boolean) => void
  setTutorialSeen: (tutorialSeen: boolean) => void
  /** Puts every setting back to how DrawAir starts. */
  reset: () => void
}

export const DEFAULT_SETTINGS: SettingsValues = {
  mirrored: true,
  cameraId: null,
  penHand: 'Right',
  inkColor: inkConfig.defaultColor,
  brushSize: inkConfig.defaultSize,
  mode: 'draw',
  charset: 'upper',
  statsOpen: false,
  cameraPicture: true,
  plainBackground: 'dark',
  exportBackground: 'transparent',
  sensitivity: 'medium',
  smoothing: 'medium',
  pressTime: 'medium',
  fistAction: 'clear',
  letterPause: 'medium',
  lowLightBoost: false,
  tutorialSeen: false,
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      setMirrored: (mirrored) => set({ mirrored }),
      setCameraId: (cameraId) => set({ cameraId }),
      setPenHand: (penHand) => set({ penHand }),
      setInkColor: (inkColor) => set({ inkColor }),
      setBrushSize: (brushSize) => set({ brushSize }),
      setMode: (mode) => set({ mode }),
      setCharset: (charset) => set({ charset }),
      setStatsOpen: (statsOpen) => set({ statsOpen }),
      setCameraPicture: (cameraPicture) => set({ cameraPicture }),
      setPlainBackground: (plainBackground) => set({ plainBackground }),
      setExportBackground: (exportBackground) => set({ exportBackground }),
      setSensitivity: (sensitivity) => set({ sensitivity }),
      setSmoothing: (smoothing) => set({ smoothing }),
      setPressTime: (pressTime) => set({ pressTime }),
      setFistAction: (fistAction) => set({ fistAction }),
      setLetterPause: (letterPause) => set({ letterPause }),
      setLowLightBoost: (lowLightBoost) => set({ lowLightBoost }),
      setTutorialSeen: (tutorialSeen) => set({ tutorialSeen }),
      // The tutorial is not offered again just because the settings were reset.
      reset: () => set(({ tutorialSeen }) => ({ ...DEFAULT_SETTINGS, tutorialSeen })),
    }),
    {
      name: 'drawair.settings',
      // Version 1 first saved only mirrored and cameraId. Settings added since
      // start at their defaults, so no migration is needed.
      version: 1,
      partialize: (state: SettingsState) => valuesOf(state),
      // Ignore saved values this version does not offer.
      merge: (saved, current) => ({ ...current, ...sanitize(saved) }),
    },
  ),
)

/** Just the settings, without the functions that change them. */
function valuesOf(state: SettingsValues): SettingsValues {
  const values: Record<string, unknown> = {}
  for (const key of Object.keys(DEFAULT_SETTINGS) as Array<keyof SettingsValues>) values[key] = state[key]
  return values as unknown as SettingsValues
}

/** Keeps the saved values this version understands. Exported for tests. */
export function sanitize(saved: unknown): Partial<SettingsValues> {
  if (typeof saved !== 'object' || saved === null) return {}
  const s = saved as Record<string, unknown>
  const out: Partial<SettingsValues> = {}
  if (typeof s.mirrored === 'boolean') out.mirrored = s.mirrored
  if (typeof s.cameraId === 'string' || s.cameraId === null) out.cameraId = s.cameraId as string | null
  if (s.penHand === 'Left' || s.penHand === 'Right') out.penHand = s.penHand
  if (inkConfig.colors.some((c) => c.value === s.inkColor)) out.inkColor = s.inkColor as string
  if (inkConfig.sizes.some((size) => size.id === s.brushSize)) out.brushSize = s.brushSize as BrushSize
  if (isWorkspaceMode(s.mode)) out.mode = s.mode
  if (isCharset(s.charset)) out.charset = s.charset
  if (typeof s.statsOpen === 'boolean') out.statsOpen = s.statsOpen
  if (typeof s.cameraPicture === 'boolean') out.cameraPicture = s.cameraPicture
  if (PLAIN_BACKGROUNDS.includes(s.plainBackground)) out.plainBackground = s.plainBackground as PlainBackground
  if (EXPORT_BACKGROUNDS.includes(s.exportBackground)) out.exportBackground = s.exportBackground as ExportBackground
  if (LEVELS.includes(s.sensitivity)) out.sensitivity = s.sensitivity as Level
  if (LEVELS.includes(s.smoothing)) out.smoothing = s.smoothing as Level
  if (DURATIONS.includes(s.pressTime)) out.pressTime = s.pressTime as Duration
  if (FIST_ACTIONS.includes(s.fistAction)) out.fistAction = s.fistAction as FistAction
  if (DURATIONS.includes(s.letterPause)) out.letterPause = s.letterPause as Duration
  if (typeof s.lowLightBoost === 'boolean') out.lowLightBoost = s.lowLightBoost
  if (typeof s.tutorialSeen === 'boolean') out.tutorialSeen = s.tutorialSeen
  return out
}

/** Line width of a brush size, as a share of the drawing's height. */
export function sizeShare(size: BrushSize): number {
  return inkConfig.sizes.find((s) => s.id === size)?.share ?? inkConfig.sizes[1].share
}
