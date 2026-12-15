import { Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { commandConfig } from '../../config/drawair.config.ts'
import { DWELL_ATTRIBUTE } from '../../interaction/useAirDrawing.ts'

interface Props {
  /** What happened, e.g. "Canvas cleared." */
  message: string
  /** Counts the clears; the message shows for a few seconds after each one. */
  clears: number
  onUndo: () => void
}

/** After something is cleared, offers a way back for a few seconds. */
export function UndoToast({ message, clears, onUndo }: Props) {
  // The number of the last clear whose message was dismissed. Clears from
  // before this screen opened are not shown again.
  const [dismissed, setDismissed] = useState(clears)

  useEffect(() => {
    if (clears === 0) return
    const timer = window.setTimeout(() => setDismissed(clears), commandConfig.undoToastMs)
    return () => window.clearTimeout(timer)
  }, [clears])

  if (clears === 0 || dismissed >= clears) return null
  return (
    <div className="toast glass" role="status">
      <span>{message}</span>
      <button
        type="button"
        className="btn btn--ghost toast__undo"
        {...{ [DWELL_ATTRIBUTE]: '' }}
        onClick={() => {
          onUndo()
          setDismissed(clears)
        }}
      >
        <Undo2 size={18} aria-hidden="true" />
        Undo
      </button>
    </div>
  )
}
