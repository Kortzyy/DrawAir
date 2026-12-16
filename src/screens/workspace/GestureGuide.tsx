import { GraduationCap, X } from 'lucide-react'
import { HandGlyph } from '../../components/HandGlyph.tsx'
import { gestureHelpFor } from '../../gestures/gestureHelp.ts'
import { POSE_GLYPHS } from '../../gestures/poseGlyphs.ts'
import { DWELL_ATTRIBUTE } from '../../interaction/dwellAttribute.ts'
import { useSettings, type WorkspaceMode } from '../../state/settingsStore.ts'

/** Buttons here can also be pressed by pointing at them with two fingers. */
const pressable = { [DWELL_ATTRIBUTE]: '' }

interface Props {
  mode: WorkspaceMode
  onClose: () => void
  onStartTutorial: () => void
}

/** How to use the current mode. Shown when no hand has been in view for a moment, and on request. */
export function GestureGuide({ mode, onClose, onStartTutorial }: Props) {
  const fistAction = useSettings((s) => s.fistAction)
  const help = gestureHelpFor(mode, fistAction)
  return (
    <section id="gesture-guide" className="guide glass" aria-labelledby="guide-title">
      <div className="guide__head">
        <h2 id="guide-title" className="guide__title">
          {help.title}
        </h2>
        <button
          type="button"
          className="icon-btn guide__close"
          {...pressable}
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
      <div className="guide__foot">
        <button type="button" className="btn btn--ghost btn--sm" {...pressable} onClick={onStartTutorial}>
          <GraduationCap size={18} aria-hidden="true" />
          Practice with the hand tutorial
        </button>
      </div>
    </section>
  )
}
