import { X } from 'lucide-react'
import { HandGlyph } from '../../components/HandGlyph.tsx'
import { GESTURE_HELP } from '../../gestures/gestureHelp.ts'
import { POSE_GLYPHS } from '../../gestures/poseGlyphs.ts'
import { DWELL_ATTRIBUTE } from '../../interaction/useAirDrawing.ts'
import type { WorkspaceMode } from '../../state/settingsStore.ts'

interface Props {
  mode: WorkspaceMode
  onClose: () => void
}

/** How to use the current mode. Shown when no hand has been in view for a moment, and on request. */
export function GestureGuide({ mode, onClose }: Props) {
  const help = GESTURE_HELP[mode]
  return (
    <section id="gesture-guide" className="guide glass" aria-labelledby="guide-title">
      <div className="guide__head">
        <h2 id="guide-title" className="guide__title">
          {help.title}
        </h2>
        <button
          type="button"
          className="icon-btn guide__close"
          {...{ [DWELL_ATTRIBUTE]: '' }}
          aria-label="Close help"
          title="Close. The Help button brings it back."
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <ul className="guide__list">
        {help.gestures.map((g) => (
          <li key={g.pose} className={`guide__item mode--${g.pose}`}>
            <HandGlyph points={POSE_GLYPHS[g.pose]} tips={g.tips} />
            <p>
              <strong>{g.action}</strong>
              <span>{g.how}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
