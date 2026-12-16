import { type ReactNode, useCallback, useState } from 'react'
import { hasUnsavedChanges, useInk } from '../drawing/inkStore.ts'
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx'
import { saveDrawingAndTell } from './drawingFile.ts'

/** What is about to replace the drawing in the workspace. */
export type Replacement = 'new' | 'open'

const WORDS: Record<Replacement, { title: string; text: string; save: string; discard: string }> = {
  new: {
    title: 'Save this drawing first?',
    text: 'It has changes that are not in your gallery yet. Starting a new drawing without saving loses them.',
    save: 'Save and start new',
    discard: 'Start new without saving',
  },
  open: {
    title: 'Save your current drawing first?',
    text: 'The drawing in the workspace has changes that are not in your gallery yet. Opening a drawing without saving loses them.',
    save: 'Save it, then open',
    discard: 'Open without saving',
  },
}

/**
 * Before the workspace's drawing is replaced, asks whether to save it, if it
 * has unsaved changes. Render `dialog` somewhere on the screen.
 */
export function useUnsavedGuard(): {
  guard: (replacement: Replacement, proceed: () => void) => void
  dialog: ReactNode
} {
  const [pending, setPending] = useState<{ replacement: Replacement; proceed: () => void } | null>(null)

  const guard = useCallback((replacement: Replacement, proceed: () => void) => {
    if (hasUnsavedChanges(useInk.getState())) setPending({ replacement, proceed })
    else proceed()
  }, [])

  let dialog: ReactNode = null
  if (pending) {
    const words = WORDS[pending.replacement]
    dialog = (
      <ConfirmDialog
        title={words.title}
        text={words.text}
        onCancel={() => setPending(null)}
        choices={[
          {
            label: words.save,
            tone: 'primary',
            onSelect: () => {
              setPending(null)
              void saveDrawingAndTell().then((saved) => {
                if (saved) pending.proceed()
              })
            },
          },
          {
            label: words.discard,
            tone: 'danger',
            onSelect: () => {
              setPending(null)
              pending.proceed()
            },
          },
          { label: 'Cancel', onSelect: () => setPending(null) },
        ]}
      />
    )
  }
  return { guard, dialog }
}
