import { PenLine, Pencil } from 'lucide-react'
import { DWELL_ATTRIBUTE } from '../../interaction/dwellAttribute.ts'
import { useSettings, type WorkspaceMode } from '../../state/settingsStore.ts'

const MODES: ReadonlyArray<{ id: WorkspaceMode; label: string; hint: string; Icon: typeof Pencil }> = [
  { id: 'draw', label: 'Draw', hint: 'Draw pictures in the air', Icon: Pencil },
  { id: 'write', label: 'Write', hint: 'Write letters and digits that become typed text', Icon: PenLine },
]

/** Draw or Write. Also switched with the W key, or by pointing at it. */
export function ModeSwitch() {
  const mode = useSettings((s) => s.mode)
  const setMode = useSettings((s) => s.setMode)
  return (
    <div className="segmented segmented--modes glass" role="group" aria-label="Mode">
      {MODES.map(({ id, label, hint, Icon }) => (
        <button
          key={id}
          type="button"
          className="segmented__option"
          {...{ [DWELL_ATTRIBUTE]: '' }}
          aria-pressed={mode === id}
          aria-keyshortcuts="W"
          title={`${hint} (W)`}
          onClick={() => setMode(id)}
        >
          <Icon size={18} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  )
}
