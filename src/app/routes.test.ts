import { describe, expect, it } from 'vitest'
import { parseRoute, routeHref, routeParam } from './routes.ts'

describe('parseRoute', () => {
  it.each([
    ['', 'home'],
    ['#', 'home'],
    ['#/', 'home'],
    ['#/workspace', 'workspace'],
    ['#/workspace/', 'workspace'],
    ['#/workspace?mode=write', 'workspace'],
    ['#/workspace/?mode=draw', 'workspace'],
    ['#/?mode=write', 'home'],
    ['#/unknown', 'home'],
  ] as const)('reads %j as %s', (hash, route) => {
    expect(parseRoute(hash)).toBe(route)
  })

  it('round-trips with routeHref', () => {
    expect(parseRoute(routeHref('workspace'))).toBe('workspace')
    expect(parseRoute(routeHref('home'))).toBe('home')
    expect(parseRoute(routeHref('workspace', { mode: 'write' }))).toBe('workspace')
  })
})

describe('routeParam', () => {
  it('reads a value from the query', () => {
    expect(routeParam('#/workspace?mode=write', 'mode')).toBe('write')
    expect(routeParam(routeHref('workspace', { mode: 'draw' }), 'mode')).toBe('draw')
  })

  it('is null without a query or without that value', () => {
    expect(routeParam('#/workspace', 'mode')).toBeNull()
    expect(routeParam('#/workspace?other=1', 'mode')).toBeNull()
    expect(routeParam('', 'mode')).toBeNull()
  })

  it('leaves out an empty query', () => {
    expect(routeHref('workspace', {})).toBe('#/workspace')
  })
})
