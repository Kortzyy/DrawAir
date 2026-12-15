import { ArrowLeft, ArrowLeftRight, CircleExclamationPoint, CircleQuestionMark, Hand, RefreshCw, Video } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { routeHref, routeParam } from '../../app/routes.ts'
import { useCamera } from '../../camera/useCamera.ts'
import { overlayConfig } from '../../config/drawair.config.ts'
import { useInk } from '../../drawing/inkStore.ts'
import type { PenStatus } from '../../interaction/airController.ts'
import { DWELL_ATTRIBUTE, useAirDrawing } from '../../interaction/useAirDrawing.ts'
import { isWorkspaceMode, useSettings } from '../../state/settingsStore.ts'
import { useHandTracking } from '../../vision/useHandTracking.ts'
import { finishLetter } from '../../writing/readLetter.ts'
import { useLetterReader } from '../../writing/useLetterReader.ts'
import { useWriting } from '../../writing/writingStore.ts'
import { CameraPanel } from './CameraPanel.tsx'
import { GestureGuide } from './GestureGuide.tsx'
import { GuessChips } from './GuessChips.tsx'
import { MetricsHud } from './MetricsHud.tsx'
import { ModeSwitch } from './ModeSwitch.tsx'
import { StatusPill } from './StatusPill.tsx'
import { type Flyout, Toolbar } from './Toolbar.tsx'
import { UndoToast } from './UndoToast.tsx'
import { workspaceStatus } from './status.ts'
import { WritingBox } from './WritingBox.tsx'
import { WritingPanel } from './WritingPanel.tsx'
import { WritingTools } from './WritingTools.tsx'
import './Workspace.css'
import './Writing.css'

/**
 * The gesture guide shows by itself while no hand has been in view for a
 * moment ('auto'), stays up after the Help button opens it ('open'), and stays
 * away once closed until Help is pressed again ('closed').
 */
type GuideState = 'auto' | 'open' | 'closed'

export default function Workspace() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const inkRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const mirrored = useSettings((s) => s.mirrored)
  const setMirrored = useSettings((s) => s.setMirrored)
  const penHand = useSettings((s) => s.penHand)
  const setPenHand = useSettings((s) => s.setPenHand)
  const mode = useSettings((s) => s.mode)
  const setMode = useSettings((s) => s.setMode)
  const inkClears = useInk((s) => s.clears)
  const undoInk = useInk((s) => s.undo)
  const textClears = useWriting((s) => s.clears)
  const undoClearText = useWriting((s) => s.undoClear)
  const [flyout, setFlyout] = useState<Flyout>(null)
  const [guide, setGuide] = useState<GuideState>('auto')

  const writing = mode === 'write'
  const reader = useLetterReader(writing)
  const readerRef = reader.readerRef
  const camera = useCamera(videoRef)
  const live = camera.state.phase === 'live'
  // Starting a line closes an open color or size list, and the help.
  const onPenStatus = useCallback((pen: PenStatus) => {
    if (pen.mode !== 'draw') return
    setFlyout(null)
    setGuide((g) => (g === 'open' ? 'closed' : g))
  }, [])
  const air = useAirDrawing({
    inkCanvasRef: inkRef,
    active: live,
    mode,
    readerRef: reader.readerRef,
    onStatus: onPenStatus,
  })
  const tracking = useHandTracking({ videoRef, canvasRef: overlayRef, active: live, mirrored, onFrame: air.onFrame })
  const status = workspaceStatus(camera.state, tracking.tracker, tracking.handCount, air.status, mode)
  const ready = live && tracking.tracker.phase === 'ready'
  const handAway = ready && tracking.handCount === 0 && air.status.mode === 'none'
  const [handAwayLong, setHandAwayLong] = useState(false)
  useEffect(() => {
    if (!handAway) return
    const timer = window.setTimeout(() => setHandAwayLong(true), overlayConfig.guideDelayMs)
    return () => {
      window.clearTimeout(timer)
      setHandAwayLong(false)
    }
  }, [handAway])
  const guideShown = guide === 'open' || (guide === 'auto' && handAway && handAwayLong)
  // The tools go on the side of the screen where the drawing hand appears,
  // so it can reach them without crossing the body.
  const toolbarSide = (penHand === 'Right') === mirrored ? 'right' : 'left'

  useEffect(() => {
    document.title = 'Workspace · DrawAir'
    headingRef.current?.focus()
  }, [])

  // A link can ask for a mode (#/workspace?mode=write). After that the
  // address follows the mode, so reloading or sharing it keeps the mode.
  useLayoutEffect(() => {
    const requested = routeParam(window.location.hash, 'mode')
    if (isWorkspaceMode(requested)) setMode(requested)
  }, [setMode])
  useEffect(() => {
    const href = routeHref('workspace', { mode })
    if (window.location.hash !== href) window.history.replaceState(window.history.state, '', href)
  }, [mode])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTypingTarget(event.target)) return
      const settings = useSettings.getState()
      const key = event.key.toLowerCase()
      const command = event.ctrlKey || event.metaKey
      if (command && !event.altKey && (key === 'z' || key === 'y')) {
        if (settings.mode !== 'draw') return
        event.preventDefault()
        const ink = useInk.getState()
        if (key === 'y' || event.shiftKey) ink.redo()
        else ink.undo()
        return
      }
      if (command || event.altKey) return
      if (key === 'w') {
        settings.setMode(settings.mode === 'write' ? 'draw' : 'write')
        setFlyout(null)
      } else if (key === 'escape') {
        setFlyout(null)
        setGuide((g) => (g === 'open' ? 'closed' : g))
      } else if (settings.mode === 'draw') {
        if (key === 'b') useInk.getState().setTool('brush')
        else if (key === 'e') useInk.getState().setTool('eraser')
      } else if (event.key === 'Backspace') {
        event.preventDefault()
        useWriting.getState().deleteBack()
      } else if (event.key === ' ' && !isPressable(event.target)) {
        // On a focused button, Space presses the button instead.
        event.preventDefault()
        finishLetter(readerRef.current)
        useWriting.getState().space()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [readerRef])

  return (
    <div className={`workspace workspace--${mode}`}>
      <div className={`stage${mirrored ? ' stage--mirrored' : ''}${live ? ' stage--live' : ''}`} aria-hidden="true">
        <video ref={videoRef} className="stage__video" muted playsInline autoPlay />
        {/* Under the ink, so the letter's lines are drawn over it. */}
        {live && writing && <WritingBox reader={reader.state} />}
        <canvas ref={inkRef} className="stage__ink" />
        <canvas ref={overlayRef} className="stage__overlay" />
      </div>

      <header className="topbar">
        <a className="btn btn--ghost glass" href="#/" aria-label="Back to home">
          <ArrowLeft size={20} aria-hidden="true" />
          <span className="btn__label">Home</span>
        </a>
        <h1 ref={headingRef} tabIndex={-1} className="sr-only">
          {writing ? 'Air writing workspace' : 'Air drawing workspace'}
        </h1>
        <ModeSwitch />
        <div className="topbar__status">
          <StatusPill status={status} />
        </div>
        <div className="topbar__tools">
          {live && camera.cameras.length > 1 && (
            <label className="camera-picker glass">
              <Video size={18} aria-hidden="true" />
              <span className="sr-only">Camera</span>
              <select
                value={camera.activeId ?? ''}
                onChange={(event) => camera.selectCamera(event.target.value)}
              >
                {camera.activeId === null && <option value="">Default camera</option>}
                {camera.cameras.map((device) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {live && (
            <button
              type="button"
              className="btn btn--ghost glass"
              onClick={() => setPenHand(penHand === 'Right' ? 'Left' : 'Right')}
              title="The hand that draws when both are in view. Press to switch."
            >
              <Hand size={20} aria-hidden="true" className={penHand === 'Left' ? 'flip-x' : undefined} />
              <span className="sr-only">Drawing hand: </span>
              <span className="btn__label">{penHand === 'Right' ? 'Right hand' : 'Left hand'}</span>
            </button>
          )}
          {live && (
            <button
              type="button"
              className="btn btn--ghost glass toggle"
              aria-pressed={mirrored}
              onClick={() => setMirrored(!mirrored)}
              title="Show the camera like a mirror"
            >
              <ArrowLeftRight size={20} aria-hidden="true" />
              <span className="btn__label">Mirror</span>
            </button>
          )}
          {live && (
            <button
              type="button"
              className="btn btn--ghost glass toggle"
              {...{ [DWELL_ATTRIBUTE]: '' }}
              aria-expanded={guideShown}
              aria-controls={guideShown ? 'gesture-guide' : undefined}
              title="Show how to use your hands"
              onClick={() => setGuide(guideShown ? 'closed' : 'open')}
            >
              <CircleQuestionMark size={20} aria-hidden="true" />
              <span className="btn__label">Help</span>
            </button>
          )}
        </div>
      </header>

      {live && writing && <GuessChips />}

      {camera.state.phase !== 'live' && <CameraPanel state={camera.state} onStart={camera.start} />}

      {live && tracking.tracker.phase === 'error' && (
        <section className="panel panel--error glass" role="alert" aria-labelledby="tracking-error-title">
          <CircleExclamationPoint className="panel__icon" size={32} aria-hidden="true" />
          <h2 id="tracking-error-title">Hand tracking stopped</h2>
          <p>MediaPipe could not run in this browser. Try again, or use an up-to-date desktop browser.</p>
          <p className="panel__detail">{tracking.tracker.message}</p>
          <div className="panel__actions">
            <button type="button" className="btn btn--primary" onClick={tracking.retry}>
              <RefreshCw size={18} aria-hidden="true" />
              Try again
            </button>
          </div>
        </section>
      )}

      <UndoToast message="Canvas cleared." clears={inkClears} onUndo={undoInk} />
      <UndoToast message="Text cleared." clears={textClears} onUndo={undoClearText} />

      {/* Stacked along the bottom, so nothing covers anything else. On wide
          screens the drawing tools leave it for the side of the drawing hand. */}
      <div className="dock">
        {guideShown && <GestureGuide mode={mode} onClose={() => setGuide('closed')} />}
        {live && !writing && <Toolbar flyout={flyout} onFlyout={setFlyout} side={toolbarSide} />}
        {live && writing && <WritingTools side={toolbarSide} readerRef={reader.readerRef} />}
        {live && (
          <MetricsHud
            metrics={tracking.metrics}
            engine={tracking.tracker.phase === 'ready' ? tracking.tracker : null}
          />
        )}
        {live && writing && <WritingPanel reader={reader.state} onRetry={reader.retry} />}
      </div>
    </div>
  )
}

/** Keys typed into a form field are not shortcuts. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)
}

/** Elements that Space presses. */
function isPressable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a[href], summary, [role="button"]') !== null
}
