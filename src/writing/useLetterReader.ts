// Loads the letter reader the first time Air Writing is opened and keeps it
// for the visit. A failed load can be tried again, like hand tracking.

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { type LetterReader, loadLetterReader } from './recognizer.ts'

export type ReaderState = { phase: 'loading' } | { phase: 'ready' } | { phase: 'error'; message: string }

export interface LetterReading {
  state: ReaderState
  /** The loaded reader, for the per-frame code; null until it is ready. */
  readerRef: RefObject<LetterReader | null>
  retry: () => void
}

/** What happened to one attempt at loading the reader. */
interface Outcome {
  attempt: number
  state: Exclude<ReaderState, { phase: 'loading' }>
}

export function useLetterReader(enabled: boolean): LetterReading {
  const [attempt, setAttempt] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const readerRef = useRef<LetterReader | null>(null)
  const state: ReaderState = outcome?.attempt === attempt ? outcome.state : { phase: 'loading' }

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    loadLetterReader().then(
      (reader) => {
        // The reader is shared for the whole visit, so keep it even if this
        // screen has moved on.
        readerRef.current = reader
        if (!cancelled) setOutcome({ attempt, state: { phase: 'ready' } })
      },
      (error: unknown) => {
        if (!cancelled) setOutcome({ attempt, state: { phase: 'error', message: messageOf(error) } })
      },
    )
    return () => {
      cancelled = true
    }
  }, [enabled, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  return { state, readerRef, retry }
}

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error) return error
  return 'Unknown error'
}
