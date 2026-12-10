import { describe, expect, it } from 'vitest'
import { parseRoute, routeHref } from './routes.ts'

describe('parseRoute', () => {
  it.each([
    ['', 'home'],
    ['#', 'home'],
    ['#/', 'home'],
    ['#/workspace', 'workspace'],
    ['#/workspace/', 'workspace'],
    ['#/unknown', 'home'],
  ] as const)('reads %j as %s', (hash, route) => {
    expect(parseRoute(hash)).toBe(route)
  })

  it('round-trips with routeHref', () => {
    expect(parseRoute(routeHref('workspace'))).toBe('workspace')
    expect(parseRoute(routeHref('home'))).toBe('home')
  })
})
