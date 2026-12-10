// Two screens for now, addressed by the URL hash (#/ and #/workspace), so the
// site works as plain static files on any host and the back button works.

import { useSyncExternalStore } from 'react'

export type Route = 'home' | 'workspace'

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '')
  return path === '/workspace' ? 'workspace' : 'home'
}

export function routeHref(route: Route): string {
  return route === 'workspace' ? '#/workspace' : '#/'
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, () => parseRoute(window.location.hash))
}
