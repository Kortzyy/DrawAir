// What Air Writing types: capital letters, small letters or digits.
//
// The model reads 36 characters, 0-9 and A-Z, with capital and small letters
// as one class (see ml/README.md). The chosen set narrows its guesses and
// decides the case, so "0" and "O", or "5" and "S", are never mixed up.

export type Charset = 'upper' | 'lower' | 'digits'

/** The model's labels, in its output order. */
export const MODEL_LABELS = [...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'] as const

export const CHARSETS: ReadonlyArray<{ id: Charset; label: string; name: string }> = [
  { id: 'upper', label: 'ABC', name: 'Capital letters' },
  { id: 'lower', label: 'abc', name: 'Small letters' },
  { id: 'digits', label: '123', name: 'Digits' },
]

/** Whether a model label belongs to a set. */
export function inCharset(label: string, charset: Charset): boolean {
  const digit = label >= '0' && label <= '9'
  return charset === 'digits' ? digit : !digit
}

/** How a model label is typed in a set. */
export function typed(label: string, charset: Charset): string {
  return charset === 'lower' ? label.toLowerCase() : label
}

export function isCharset(value: unknown): value is Charset {
  return value === 'upper' || value === 'lower' || value === 'digits'
}
