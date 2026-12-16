// One short message at a time, such as "Canvas cleared" or "Saved to your
// gallery", often with one action: Undo, or a link. A newer message replaces
// an older one.

import { create } from 'zustand'

export interface ToastAction {
  label: string
  icon: 'undo' | 'gallery' | 'refresh'
  /** For a link, its address. */
  href?: string
  /** For a button, what it does. */
  run?: () => void
}

export interface Toast {
  id: number
  text: string
  tone: 'info' | 'error'
  action?: ToastAction
  /** Stays until it is dismissed or replaced, even on another screen. */
  persist: boolean
}

export interface ToastOptions {
  tone?: Toast['tone']
  action?: ToastAction
  persist?: boolean
}

interface ToastState {
  toast: Toast | null
  show: (text: string, options?: ToastOptions) => void
  dismiss: (id: number) => void
}

let lastId = 0

export const useToast = create<ToastState>()((set) => ({
  toast: null,
  show: (text, { tone = 'info', action, persist = false } = {}) =>
    set({ toast: { id: ++lastId, text, tone, action, persist } }),
  dismiss: (id) => set(({ toast }) => (toast?.id === id ? { toast: null } : {})),
}))

export function showToast(text: string, options?: ToastOptions): void {
  useToast.getState().show(text, options)
}
