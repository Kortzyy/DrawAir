// Two screens for now, addressed by the URL hash (#/ and #/workspace), so the
// site works as plain static files on any host and the back button works.
// The workspace also takes a mode, as in #/workspace?mode=write, so a link
// can open Air Writing directly.

import { useSyncExternalStore } from 'react'

export type Route = 'home' | 'workspace'

export function parseRoute(hash: string): Route {
  const path = pathOf(hash).replace(/\/+$/, '')
  return path === '/workspace' ? 'workspace' : 'home'
}

/** One value from the hash's query, as in #/workspace?mode=write, or null. */
export function routeParam(hash: string, name: string): string | null {
  const start = hash.indexOf('?')
  return start < 0 ? null : new URLSearchParams(hash.slice(start + 1)).get(name)
}

export function routeHref(route: Route, params: Record<string, string> = {}): string {
  const base = route === 'workspace' ? '#/workspace' : '#/'
  const query = new URLSearchParams(params).toString()
  return query ? `${base}?${query}` : base
}

function pathOf(hash: string): string {
  const path = hash.replace(/^#/, '')
  const query = path.indexOf('?')
  return query < 0 ? path : path.slice(0, query)
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, () => parseRoute(window.location.hash))
}
