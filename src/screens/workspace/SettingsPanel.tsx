import { CircleExclamationPoint, GraduationCap, LoaderCircle, RotateCcw, X } from 'lucide-react'
import { type CSSProperties, useEffect, useId, useRef, useState } from 'react'
import type { CameraDevice } from '../../camera/camera.ts'
import { commandConfig, dwellConfig, inkConfig, writingConfig } from '../../config/drawair.config.ts'
import { EXPORT_BACKGROUNDS } from '../../gallery/exportBackgrounds.ts'
import { DWELL_ATTRIBUTE } from '../../interaction/dwellAttribute.ts'
import type { BoostState } from '../../lowlight/boostState.ts'
import {
  type BrushSize,
  type Duration,
  type FistAction,
  type Level,
  useSettings,
} from '../../state/settingsStore.ts'
import { ConfirmDialog } from '../../ui/ConfirmDialog.tsx'
import { ChoiceField, SwitchField } from '../../ui/fields.tsx'
import './Settings.css'

const seconds = (ms: number) => `${(ms / 1000).toLocaleString('en', { maximumFractionDigits: 1 })} s`

const SENSITIVITY_HINTS: Record<Level, string> = {
  low: 'Only clear, well-lit hands are tracked, so nothing else is mistaken for one.',
  medium: 'MediaPipe’s standard setting.',
  high: 'Finds hands in dim light or farther away, but may mistake other things for a hand.',
}

const SMOOTHING_HINTS: Record<Level, string> = {
  low: 'The pen follows your finger closely. Lines show more wobble.',
  medium: 'Steady lines without noticeable lag.',
  high: 'Very steady lines. The pen trails a little behind fast movements.',
}

const FIST_HINTS: Record<FistAction, string> = {
  clear: `Hold a fist for ${seconds(commandConfig.fistHoldMs.clear)} to clear the canvas. Undo brings it back.`,
  undo: `Hold a fist for ${seconds(commandConfig.fistHoldMs.undo)} to undo the last step.`,
  save: `Hold a fist for ${seconds(commandConfig.fistHoldMs.save)} to save the drawing to your gallery.`,
  none: 'A fist does nothing in Draw mode. In Write mode it still deletes the last letter.',
}

const durations = (ms: Record<Duration, number>) =>
  (['short', 'medium', 'long'] as const).map((value) => ({ value, label: seconds(ms[value]) }))

interface Props {
  /** The side of the screen it opens on: away from the tools. */
  side: 'left' | 'right'
  cameras: readonly CameraDevice[]
  activeCameraId: string | null
  onSelectCamera: (deviceId: string) => void
  boost: BoostState
  onStartTutorial: () => void
  onClose: () => void
}

/**
 * Every setting, in a panel beside the camera picture. Changes apply at once,
 * so sensitivity or smoothing can be tried with the hand while it is open.
 */
export function SettingsPanel({
  side,
  cameras,
  activeCameraId,
  onSelectCamera,
  boost,
  onStartTutorial,
  onClose,
}: Props) {
  const s = useSettings()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const cameraSelectId = useId()
  const [confirmReset, setConfirmReset] = useState(false)

  // Focus moves to the panel when it opens.
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  return (
    <aside
      id="settings-panel"
      className={`settings settings--${side} glass`}
      aria-labelledby="settings-title"
      data-no-shortcuts=""
    >
      <div className="settings__head">
        <h2 id="settings-title" ref={headingRef} tabIndex={-1}>
          Settings
        </h2>
        <button
          type="button"
          className="icon-btn"
          {...{ [DWELL_ATTRIBUTE]: '' }}
          aria-label="Close settings"
          title="Close settings (Esc)"
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <p className="settings__intro">Changes apply right away, so you can try them with your hand. They are saved in this browser.</p>

      <div className="settings__body">
        <section className="settings__section" aria-labelledby="settings-camera">
          <h3 id="settings-camera">Camera</h3>
          {cameras.length > 1 ? (
            <div className="field">
              <label className="field__label" htmlFor={cameraSelectId}>
                Camera
              </label>
              <select
                id={cameraSelectId}
                className="select"
                value={activeCameraId ?? ''}
                onChange={(event) => onSelectCamera(event.target.value)}
              >
                {activeCameraId === null && <option value="">Default camera</option>}
                {cameras.map((device) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="field__hint">
              {cameras.length === 1 ? `Camera: ${cameras[0].label}.` : 'Turn on the camera to choose between cameras.'}
            </p>
          )}
          <SwitchField
            label="Mirror the picture"
            hint="Like a mirror: move your hand right and it moves right on screen."
            checked={s.mirrored}
            onChange={s.setMirrored}
          />
          <SwitchField
            label="Show the camera picture"
            hint="Hidden, the drawing has a plain background. Your hand is still tracked and shown."
            checked={s.cameraPicture}
            onChange={s.setCameraPicture}
          />
          <ChoiceField
            label="Background without the camera picture"
            value={s.plainBackground}
            options={[
              { value: 'dark', label: 'Dark' },
              { value: 'white', label: 'White' },
            ]}
            onChange={s.setPlainBackground}
          />
        </section>

        <section className="settings__section" aria-labelledby="settings-hands">
          <h3 id="settings-hands">Hand tracking</h3>
          <ChoiceField
            label="Drawing hand"
            hint="The hand that draws when both are in view."
            value={s.penHand}
            options={[
              { value: 'Right', label: 'Right' },
              { value: 'Left', label: 'Left' },
            ]}
            onChange={s.setPenHand}
          />
          <ChoiceField
            label="Hand detection sensitivity"
            hint={SENSITIVITY_HINTS[s.sensitivity]}
            value={s.sensitivity}
            options={[
              { value: 'low', label: 'Low' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'High' },
            ]}
            onChange={s.setSensitivity}
          />
          <ChoiceField
            label="Smoothing"
            hint={SMOOTHING_HINTS[s.smoothing]}
            value={s.smoothing}
            options={[
              { value: 'low', label: 'Less' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'More' },
            ]}
            onChange={s.setSmoothing}
          />
          <SwitchField
            label="Low-light boost"
            hint="Brightens a dark camera picture with OpenCV before your hands are tracked. It helps in a dim room, not in the dark. The first time, it downloads about 13 MB."
            checked={s.lowLightBoost}
            onChange={s.setLowLightBoost}
          />
          <BoostStatus boost={boost} />
        </section>

        <section className="settings__section" aria-labelledby="settings-gestures">
          <h3 id="settings-gestures">Gestures</h3>
          <ChoiceField
            label="Press by pointing: hold time"
            hint="How long to hold two fingers still on a button to press it."
            value={s.pressTime}
            options={durations(dwellConfig.pressMs)}
            onChange={s.setPressTime}
          />
          <ChoiceField
            label="Fist in Draw mode"
            hint={FIST_HINTS[s.fistAction]}
            value={s.fistAction}
            options={[
              { value: 'clear', label: 'Clear' },
              { value: 'undo', label: 'Undo' },
              { value: 'save', label: 'Save' },
              { value: 'none', label: 'Nothing' },
            ]}
            onChange={s.setFistAction}
          />
          <ChoiceField
            label="Write mode: pause before a letter is read"
            hint="How long the pen stays up before the letter you wrote is read and typed."
            value={s.letterPause}
            options={durations(writingConfig.letterPauseMs)}
            onChange={s.setLetterPause}
          />
        </section>

        <section className="settings__section" aria-labelledby="settings-drawing">
          <h3 id="settings-drawing">Drawing</h3>
          <fieldset className="field">
            <legend className="field__label">Brush color</legend>
            <div className="swatch-choices">
              {inkConfig.colors.map((color) => (
                <label key={color.value} className="swatch-choice" title={color.name}>
                  <input
                    type="radio"
                    name="settings-ink-color"
                    value={color.value}
                    checked={s.inkColor === color.value}
                    onChange={() => s.setInkColor(color.value)}
                  />
                  <span className="swatch-choice__dot" style={{ '--swatch': color.value } as CSSProperties} />
                  <span className="sr-only">{color.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <ChoiceField
            label="Brush size"
            value={s.brushSize}
            options={inkConfig.sizes.map((size) => ({ value: size.id as BrushSize, label: size.name }))}
            onChange={s.setBrushSize}
          />
          <p className="field__hint settings__note">The toolbar changes these too. DrawAir remembers your last choice.</p>
          <ChoiceField
            label="Background of exported PNGs"
            hint="Used by the gallery’s PNG buttons. Export in the top bar offers all three and remembers your choice."
            value={s.exportBackground}
            options={EXPORT_BACKGROUNDS.map((background) => ({ value: background.id, label: background.name }))}
            onChange={s.setExportBackground}
          />
        </section>
      </div>

      <div className="settings__foot">
        <button type="button" className="btn btn--ghost" {...{ [DWELL_ATTRIBUTE]: '' }} onClick={onStartTutorial}>
          <GraduationCap size={18} aria-hidden="true" />
          Hand tutorial
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => setConfirmReset(true)}>
          <RotateCcw size={18} aria-hidden="true" />
          Reset settings
        </button>
      </div>

      {confirmReset && (
        <ConfirmDialog
          title="Reset every setting?"
          text="Camera, hand tracking, gestures, brush and export settings go back to how DrawAir starts. Your drawings and text are not affected."
          onCancel={() => setConfirmReset(false)}
          choices={[
            {
              label: 'Reset settings',
              tone: 'danger',
              onSelect: () => {
                useSettings.getState().reset()
                setConfirmReset(false)
              },
            },
            { label: 'Cancel', onSelect: () => setConfirmReset(false) },
          ]}
        />
      )}
    </aside>
  )
}

function BoostStatus({ boost }: { boost: BoostState }) {
  if (boost.phase === 'loading') {
    return (
      <p className="settings__status" role="status">
        <LoaderCircle size={16} className="spin" aria-hidden="true" />
        Loading OpenCV…
      </p>
    )
  }
  if (boost.phase === 'error') {
    return (
      <p className="settings__status settings__status--error" role="alert">
        <CircleExclamationPoint size={16} aria-hidden="true" />
        The low-light boost stopped: {boost.message} Hand tracking goes on without it. Switch it off and on to try
        again.
      </p>
    )
  }
  if (boost.phase === 'on') {
    return (
      <p className="settings__status" role="status">
        On. The performance numbers show how long each frame takes.
      </p>
    )
  }
  return null
}
