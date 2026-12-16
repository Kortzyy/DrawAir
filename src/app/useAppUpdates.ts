// Registers the service worker that lets DrawAir work offline and be
// installed, and says when it is ready offline or a new version is waiting.
// A new version is never swapped in by surprise: it waits for Reload, or for
// the next visit.

import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { showToast } from '../ui/toastStore.ts'

export function useAppUpdates(): void {
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error: unknown) {
      console.warn('DrawAir: offline use is not available in this browser.', error)
    },
  })

  // The app itself is kept now. Hand tracking and the letter model are kept
  // the first time they are used, so drawing and writing work offline after
  // one use each with a connection.
  useEffect(() => {
    if (offlineReady) showToast('DrawAir can now open offline in this browser.')
  }, [offlineReady])

  useEffect(() => {
    if (!needRefresh) return
    showToast('A new version of DrawAir is ready.', {
      persist: true,
      // Your drawing and text are kept in this browser, so reloading loses nothing.
      action: { label: 'Reload', icon: 'refresh', run: () => void updateServiceWorker(true) },
    })
  }, [needRefresh, updateServiceWorker])
}
