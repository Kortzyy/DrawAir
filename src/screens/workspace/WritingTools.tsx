import { Check, Copy, Delete, FileDown, Space, Trash2 } from 'lucide-react'
import { type RefObject, useEffect, useState } from 'react'
import { downloadText } from '../../gallery/drawingFile.ts'
import { useSettings } from '../../state/settingsStore.ts'
import { CHARSETS } from '../../writing/charset.ts'
import { finishLetter } from '../../writing/readLetter.ts'
import type { LetterReader } from '../../writing/recognizer.ts'
import { useWriting } from '../../writing/writingStore.ts'
import { ToolButton } from './Toolbar.tsx'
import { TYPED_TEXT_ID } from './WritingPanel.tsx'

/** How long the Copy button shows a check mark after copying. */
const COPIED_MS = 1500

interface Props {
  /** The side of the screen the writing hand is on, so the tools are in easy reach. */
  side: 'left' | 'right'
  /** Reads a letter that is still waiting before Space or Copy acts. */
  readerRef: RefObject<LetterReader | null>
}

/**
 * Air Writing's tools, on the writing hand's side like the drawing tools:
 * what to write (capital letters, small letters or digits), Space, Delete,
 * Copy, Download and Clear. Each can be pressed by pointing at it.
 */
export function WritingTools({ side, readerRef }: Props) {
  const text = useWriting((s) => s.text)
  const canDelete = useWriting((s) => s.letter.strokes.length > 0 || s.text.length > 0)
  // A letter whose lines are written but not yet read.
  const waiting = useWriting((s) => s.letter.strokes.length > 0)
  const space = useWriting((s) => s.space)
  const deleteBack = useWriting((s) => s.deleteBack)
  const clearText = useWriting((s) => s.clearText)
  const notify = useWriting((s) => s.notify)
  const charset = useSettings((s) => s.charset)
  const setCharset = useSettings((s) => s.setCharset)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS)
    return () => window.clearTimeout(timer)
  }, [copied])

  const copy = async () => {
    finishLetter(readerRef.current)
    try {
      if (!navigator.clipboard) throw new Error('No clipboard access')
      await navigator.clipboard.writeText(useWriting.getState().text)
      setCopied(true)
      notify('Copied to the clipboard')
    } catch {
      // Some browsers allow copying only right after a click or a key press,
      // so pressing Copy by pointing can be refused. Select the text instead.
      const typedText = document.getElementById(TYPED_TEXT_ID)
      if (typedText) selectContents(typedText)
      notify('The text is selected. Copy it with your keyboard.')
    }
  }

  const canSpace = text.length > 0 && !text.endsWith(' ')

  return (
    <div className={`toolbar toolbar--${side} glass`} role="group" aria-label="Writing tools">
      {CHARSETS.map((c) => (
        <ToolButton
          key={c.id}
          // Starts with the text on the button, so a voice command such as
          // "click ABC" finds it.
          label={`${c.label}, ${c.name.toLowerCase()}`}
          tip={c.name}
          pressed={charset === c.id}
          onClick={() => setCharset(c.id)}
        >
          <span className="tool__text" aria-hidden="true">
            {c.label}
          </span>
        </ToolButton>
      ))}

      <span className="toolbar__divider" aria-hidden="true" />

      <ToolButton
        label="Space"
        shortcut="Space"
        disabled={!canSpace && !waiting}
        onClick={() => {
          finishLetter(readerRef.current)
          space()
        }}
      >
        <Space size={22} aria-hidden="true" />
      </ToolButton>
      <ToolButton label="Delete" shortcut="Backspace" disabled={!canDelete} onClick={() => deleteBack()}>
        <Delete size={22} aria-hidden="true" />
      </ToolButton>

      <span className="toolbar__divider" aria-hidden="true" />

      <ToolButton
        label={copied ? 'Copied' : 'Copy text'}
        disabled={text.length === 0 && !waiting}
        onClick={() => void copy()}
      >
        {copied ? <Check size={22} aria-hidden="true" /> : <Copy size={22} aria-hidden="true" />}
      </ToolButton>
      <ToolButton
        label="Download as a text file"
        disabled={text.length === 0 && !waiting}
        onClick={() => {
          finishLetter(readerRef.current)
          const typed = useWriting.getState().text
          if (typed.length > 0) downloadText(typed)
        }}
      >
        <FileDown size={22} aria-hidden="true" />
      </ToolButton>
      <ToolButton label="Clear text" danger disabled={text.length === 0} onClick={() => clearText()}>
        <Trash2 size={22} aria-hidden="true" />
      </ToolButton>
    </div>
  )
}

function selectContents(element: HTMLElement): void {
  const selection = window.getSelection()
  if (!selection) return
  const range = document.createRange()
  range.selectNodeContents(element)
  selection.removeAllRanges()
  selection.addRange(range)
}
