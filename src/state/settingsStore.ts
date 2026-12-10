// User settings, saved in this browser's localStorage. Nothing leaves the device.

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SettingsState {
  /** Show the camera like a mirror. Only the display flips; tracking is unaffected. */
  mirrored: boolean
  /** The camera chosen last time, or null for the browser's default front camera. */
  cameraId: string | null
  setMirrored: (mirrored: boolean) => void
  setCameraId: (cameraId: string | null) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      mirrored: true,
      cameraId: null,
      setMirrored: (mirrored) => set({ mirrored }),
      setCameraId: (cameraId) => set({ cameraId }),
    }),
    {
      name: 'drawair.settings',
      version: 1,
      partialize: ({ mirrored, cameraId }) => ({ mirrored, cameraId }),
    },
  ),
)
