import { Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { commandConfig } from '../../config/drawair.config.ts'
import { useInk } from '../../drawing/inkStore.ts'
import { DWELL_ATTRIBUTE } from '../../interaction/useAirDrawing.ts'

/** After the canvas is cleared, offers a way back for a few seconds. */
export function UndoToast() {
  const clears = useInk((s) => s.clears)
  const undo = useInk((s) => s.undo)
  // The number of the last clear whose message was dismissed.
  const [dismissed, setDismissed] = useState(0)

  useEffect(() => {
    if (clears === 0) return
    const timer = window.setTimeout(() => setDismissed(clears), commandConfig.undoToastMs)
    return () => window.clearTimeout(timer)
  }, [clears])

  if (clears === 0 || dismissed >= clears) return null
  return (
    <div className="toast glass" role="status">
      <span>Canvas cleared.</span>
      <button
        type="button"
        className="btn btn--ghost toast__undo"
        {...{ [DWELL_ATTRIBUTE]: '' }}
        onClick={() => {
          undo()
          setDismissed(clears)
        }}
      >
        <Undo2 size={18} aria-hidden="true" />
        Undo
      </button>
    </div>
  )
}
