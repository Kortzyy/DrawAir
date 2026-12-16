import { type KeyboardEvent, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { DWELL_ATTRIBUTE } from '../interaction/dwellAttribute.ts'
import './Dialog.css'

export interface DialogChoice {
  label: string
  tone?: 'primary' | 'ghost' | 'danger'
  onSelect: () => void
}

interface Props {
  title: string
  text: string
  /** The buttons, most likely choice first. Focus starts on the first. */
  choices: readonly DialogChoice[]
  onCancel: () => void
}

/** Where dialogs go: the workspace's layer under the hand overlay, or the page. */
export const DIALOG_ROOT_ID = 'dialog-root'

/**
 * Asks before something that cannot be undone. Its buttons can be pressed by
 * pointing too: in the workspace it opens under the hand overlay, so the
 * pointer shows over it.
 */
export function ConfirmDialog({ title, text, choices, onCancel }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const textId = useId()

  // Focus moves into the dialog, and back to where it was afterwards.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus()
    return () => previous?.focus()
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
      return
    }
    // Keep Tab inside the dialog.
    if (event.key !== 'Tab') return
    const buttons = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button') ?? [])
    const index = buttons.indexOf(document.activeElement as HTMLElement)
    const next = event.shiftKey ? index - 1 : index + 1
    event.preventDefault()
    buttons[(next + buttons.length) % buttons.length]?.focus()
  }

  return createPortal(
    <div className="dialog-backdrop">
      <div
        ref={dialogRef}
        className="dialog glass"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        onKeyDown={onKeyDown}
      >
        <h2 id={titleId}>{title}</h2>
        <p id={textId}>{text}</p>
        <div className="dialog__actions">
          {choices.map((choice) => (
            <button
              key={choice.label}
              type="button"
              className={`btn btn--${choice.tone ?? 'ghost'}`}
              {...{ [DWELL_ATTRIBUTE]: '' }}
              onClick={choice.onSelect}
            >
              {choice.label}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.getElementById(DIALOG_ROOT_ID) ?? document.body,
  )
}
