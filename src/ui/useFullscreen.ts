// Full screen for the whole page, through the browser's Fullscreen API.
// Browsers allow it only right after a click or a key press, so it is not
// offered for pressing by pointing. Where the API is missing (iPhone Safari),
// `supported` is false and no button is shown.

import { useCallback, useSyncExternalStore } from 'react'

function subscribe(onChange: () => void): () => void {
  document.addEventListener('fullscreenchange', onChange)
  return () => document.removeEventListener('fullscreenchange', onChange)
}

export interface Fullscreen {
  supported: boolean
  active: boolean
  toggle: () => void
}

export function useFullscreen(): Fullscreen {
  const active = useSyncExternalStore(subscribe, () => document.fullscreenElement !== null)
  const supported = typeof document !== 'undefined' && document.fullscreenEnabled === true
  const toggle = useCallback(() => {
    const request = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    request.catch((error: unknown) => console.warn('DrawAir: full screen was refused.', error))
  }, [])
  return { supported, active, toggle }
}
