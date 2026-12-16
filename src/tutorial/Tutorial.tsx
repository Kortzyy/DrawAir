import { ArrowRight, Check, GraduationCap, MousePointer2 } from 'lucide-react'
import { useEffect } from 'react'
import { HandGlyph } from '../components/HandGlyph.tsx'
import { commandConfig, tutorialConfig } from '../config/drawair.config.ts'
import type { GlyphPose } from '../gestures/gestureHelp.ts'
import { POSE_GLYPHS } from '../gestures/poseGlyphs.ts'
import type { PenStatus } from '../interaction/airController.ts'
import { DWELL_ATTRIBUTE } from '../interaction/dwellAttribute.ts'
import { useSettings } from '../state/settingsStore.ts'
import { Landmark } from '../vision/landmarks.ts'
import { TUTORIAL_STEPS, type TutorialStep, useTutorial } from './tutorialStore.ts'
import './Tutorial.css'

/** Everything here can be pressed by pointing at it, which is half the point. */
const pressable = { [DWELL_ATTRIBUTE]: '' }

const POINT = [Landmark.INDEX_TIP]
const seconds = (ms: number) => `${(ms / 1000).toLocaleString('en', { maximumFractionDigits: 1 })} seconds`

const STEPS: Record<Exclude<TutorialStep, 'done'>, { pose: GlyphPose; tips: readonly number[]; title: string; text: string }> = {
  hand: {
    pose: 'pause',
    tips: [],
    title: 'Show your drawing hand',
    text: 'Raise it about an arm’s length from the camera, palm towards the screen.',
  },
  draw: {
    pose: 'draw',
    tips: POINT,
    title: 'Draw a line',
    text: 'Raise only your index finger and move it. These lines are just for practice.',
  },
  pause: {
    pose: 'pause',
    tips: [],
    title: 'Lift the pen',
    text: 'Open your hand. Now it moves without drawing.',
  },
  press: {
    pose: 'select',
    tips: POINT,
    title: 'Press a button by pointing',
    text: 'Raise two fingers, move the pointer onto Press me and hold still until its ring fills.',
  },
  fist: {
    pose: 'command',
    tips: [],
    title: 'Clear with a fist',
    text: `Make a fist and hold it for ${seconds(commandConfig.fistHoldMs.clear)}, until the red ring fills. It clears your practice lines.`,
  },
}

const FIST_NOTE = {
  undo: 'In your drawings, the fist is set to undo the last step instead (Settings).',
  save: 'In your drawings, the fist is set to save to the gallery instead (Settings).',
  none: 'In your drawings, the fist is switched off (Settings).',
} as const

/** The number of steps to do, without the closing card. */
const STEP_COUNT = TUTORIAL_STEPS.length - 1

interface Props {
  /** What the pen hand is doing, as the workspace shows it. */
  status: PenStatus
  onFinish: () => void
}

/** The hand tutorial, one step at a time. Each step is done by doing it. */
export function Tutorial({ status, onFinish }: Props) {
  const step = useTutorial((s) => s.step)
  const stepDone = useTutorial((s) => s.stepDone)
  const complete = useTutorial((s) => s.complete)
  const advance = useTutorial((s) => s.advance)
  const fistAction = useSettings((s) => s.fistAction)
  const index = TUTORIAL_STEPS.indexOf(step)

  // Showing a hand, and opening it, count once they have lasted a moment.
  const holding = (step === 'hand' && status.mode !== 'none') || (step === 'pause' && status.mode === 'pause')
  useEffect(() => {
    if (!holding || stepDone) return
    const timer = window.setTimeout(() => complete(step), tutorialConfig.holdMs)
    return () => window.clearTimeout(timer)
  }, [holding, stepDone, step, complete])

  // A finished step shows "Done" for a moment, then the next one appears.
  useEffect(() => {
    if (!stepDone) return
    const timer = window.setTimeout(advance, tutorialConfig.stepDoneMs)
    return () => window.clearTimeout(timer)
  }, [stepDone, advance])

  if (step === 'done') {
    return (
      <section className="tutorial glass" aria-labelledby="tutorial-title">
        <div className="tutorial__body tutorial__body--done" aria-live="polite">
          <span className="tutorial__badge" aria-hidden="true">
            <Check size={28} />
          </span>
          <div className="tutorial__copy">
            <h2 id="tutorial-title">You’re ready</h2>
            <p>
              These four hand shapes do everything in DrawAir. In Write mode, the same shapes write letters, and a
              fist deletes the last one. Help shows them again at any time.
            </p>
          </div>
          <button type="button" className="btn btn--primary btn--lg" {...pressable} onClick={onFinish}>
            Start drawing
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </div>
      </section>
    )
  }

  const content = STEPS[step]
  return (
    <section className="tutorial glass" aria-labelledby="tutorial-title">
      <div className="tutorial__head">
        <p className="tutorial__count">
          <GraduationCap size={16} aria-hidden="true" />
          Step {index + 1} of {STEP_COUNT}
        </p>
        <ol className="tutorial__dots" aria-hidden="true">
          {TUTORIAL_STEPS.slice(0, STEP_COUNT).map((s, i) => (
            <li key={s} className={i < index || (i === index && stepDone) ? 'is-done' : i === index ? 'is-current' : ''} />
          ))}
        </ol>
        <button type="button" className="btn btn--ghost btn--sm" {...pressable} onClick={onFinish}>
          Skip tutorial
        </button>
      </div>
      <div className="tutorial__body" aria-live="polite">
        <HandGlyph points={POSE_GLYPHS[content.pose]} tips={content.tips} className={`tutorial__glyph mode--${content.pose}`} />
        <div className="tutorial__copy">
          <h2 id="tutorial-title">{content.title}</h2>
          <p>{content.text}</p>
          {step === 'fist' && fistAction !== 'clear' && <p className="tutorial__note">{FIST_NOTE[fistAction]}</p>}
        </div>
        {step === 'press' && (
          <button
            type="button"
            className="btn btn--primary btn--lg tutorial__target"
            {...pressable}
            disabled={stepDone}
            onClick={() => complete('press')}
          >
            <MousePointer2 size={20} aria-hidden="true" />
            Press me
          </button>
        )}
        {stepDone && (
          <p className="tutorial__done">
            <Check size={18} aria-hidden="true" />
            Done
          </p>
        )}
      </div>
    </section>
  )
}

/** Offered once, the first time hand tracking is ready. */
export function TutorialOffer({ onStart, onDismiss }: { onStart: () => void; onDismiss: () => void }) {
  return (
    <section className="tutorial tutorial--offer glass" aria-labelledby="tutorial-offer-title">
      <span className="tutorial__badge" aria-hidden="true">
        <GraduationCap size={26} />
      </span>
      <div className="tutorial__copy">
        <h2 id="tutorial-offer-title">New to DrawAir?</h2>
        <p>Learn the four hand shapes in about a minute, by doing each one.</p>
      </div>
      <div className="tutorial__actions">
        <button type="button" className="btn btn--primary" {...pressable} onClick={onStart}>
          Start the tutorial
        </button>
        <button type="button" className="btn btn--ghost" {...pressable} onClick={onDismiss}>
          Not now
        </button>
      </div>
    </section>
  )
}
