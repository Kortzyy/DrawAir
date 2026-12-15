import { describe, expect, it } from 'vitest'
import { CHARSETS, inCharset, isCharset, MODEL_LABELS, typed } from './charset.ts'

describe('character sets', () => {
  it('splits the model labels into digits and letters', () => {
    expect(MODEL_LABELS).toHaveLength(36)
    expect(MODEL_LABELS.filter((l) => inCharset(l, 'digits'))).toEqual([...'0123456789'])
    expect(MODEL_LABELS.filter((l) => inCharset(l, 'upper'))).toHaveLength(26)
    expect(MODEL_LABELS.filter((l) => inCharset(l, 'lower'))).toHaveLength(26)
  })

  it('types letters in the case of the set', () => {
    expect(typed('A', 'upper')).toBe('A')
    expect(typed('A', 'lower')).toBe('a')
    expect(typed('7', 'digits')).toBe('7')
  })

  it('recognises saved values', () => {
    for (const c of CHARSETS) expect(isCharset(c.id)).toBe(true)
    expect(isCharset('emoji')).toBe(false)
    expect(isCharset(undefined)).toBe(false)
  })
})
