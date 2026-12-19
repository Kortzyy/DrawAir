import {
  ArrowLeft,
  CircleExclamationPoint,
  CircleQuestionMark,
  Images,
  Maximize,
  Minimize,
  RefreshCw,
  Settings,
  Video,
  VideoOff,
} from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { routeHref, routeParam } from '../../app/routes.ts'
import { useCamera } from '../../camera/useCamera.ts'
import { overlayConfig } from '../../config/drawair.config.ts'
import { useInk } from '../../drawing/inkStore.ts'
import { saveDrawingAndTell } from '../../gallery/drawingFile.ts'
import { useUnsavedGuard } from '../../gallery/useUnsavedGuard.tsx'
import type { PenStatus } from '../../interaction/airController.ts'
import { DWELL_ATTRIBUTE } from '../../interaction/dwellAttribute.ts'
import { useAirDrawing } from '../../interaction/useAirDrawing.ts'
import { isWorkspaceMode, useSettings } from '../../state/settingsStore.ts'
import { Tutorial, TutorialOffer } from '../../tutorial/Tutorial.tsx'
import { useTutorial } from '../../tutorial/tutorialStore.ts'
import { DIALOG_ROOT_ID } from '../../ui/ConfirmDialog.tsx'
import { ToastHost } from '../../ui/ToastHost.tsx'
import { showToast } from '../../ui/toastStore.ts'
import { useFullscreen } from '../../ui/useFullscreen.ts'
import { useHandTracking } from '../../vision/useHandTracking.ts'
import { finishLetter } from '../../writing/readLetter.ts'
import { useLetterReader } from '../../writing/useLetterReader.ts'
import { useWriting } from '../../writing/writingStore.ts'
import { CameraPanel } from './CameraPanel.tsx'
import { FileActions } from './FileActions.tsx'
import { GestureGuide } from './GestureGuide.tsx'
import { GuessChips } from './GuessChips.tsx'
import { MetricsHud } from './MetricsHud.tsx'
import { ModeSwitch } from './ModeSwitch.tsx'
import { SettingsPanel } from './SettingsPanel.tsx'
import { StatusPill } from './StatusPill.tsx'
import { type Flyout, Toolbar } from './Toolbar.tsx'
import { workspaceStatus } from './status.ts'
import { WritingBox } from './WritingBox.tsx'
import { WritingPanel } from './WritingPanel.tsx'
import { WritingTools } from './WritingTools.tsx'
import './Workspace.css'
import './Writing.css'

/** Top-bar buttons that can be pressed by pointing at them. */
const pressable = { [DWELL_ATTRIBUTE]: '' }

/**
 * The gesture guide shows by itself while no hand has been in view for a
 * moment ('auto'), stays up after the Help button opens it ('open'), and stays
 * away once closed until Help is pressed again ('closed').
 */
type GuideState = 'auto' | 'open' | 'closed'

export default function Workspace() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const boostRef = useRef<HTMLCanvasElement>(null)
  const inkRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const topbarRef = useRef<HTMLElement>(null)
  const dockRef = useRef<HTMLDivElement>(null)
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const mirrored = useSettings((s) => s.mirrored)
  const penHand = useSettings((s) => s.penHand)
  const mode = useSettings((s) => s.mode)
  const setMode = useSettings((s) => s.setMode)
  const cameraPicture = useSettings((s) => s.cameraPicture)
  const setCameraPicture = useSettings((s) => s.setCameraPicture)
  const plainBackground = useSettings((s) => s.plainBackground)
  const fistAction = useSettings((s) => s.fistAction)
  const lowLightBoost = useSettings((s) => s.lowLightBoost)
  const tutorialSeen = useSettings((s) => s.tutorialSeen)
  const inkClears = useInk((s) => s.clears)
  const textClears = useWriting((s) => s.clears)
  const tutorialActive = useTutorial((s) => s.active)
  const [flyout, setFlyout] = useState<Flyout>(null)
  const [guide, setGuide] = useState<GuideState>('auto')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { guard, dialog } = useUnsavedGuard()
  const fullscreen = useFullscreen()

  const writing = mode === 'write'
  const reader = useLetterReader(writing)
  const readerRef = reader.readerRef
  const camera = useCamera(videoRef)
  const live = camera.state.phase === 'live'
  // Starting a line closes an open list, and the help.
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
  const tracking = useHandTracking({
    videoRef,
    canvasRef: overlayRef,
    boostCanvasRef: boostRef,
    active: live,
    mirrored,
    lowLight: lowLightBoost,
    onFrame: air.onFrame,
  })
  const status = workspaceStatus(camera.state, tracking.tracker, tracking.handCount, air.status, mode, fistAction)
  const ready = live && tracking.tracker.phase === 'ready'
  // Offered once, when hand tracking is first ready; not over open Settings.
  const offerTutorial = ready && !tutorialSeen && !tutorialActive && !settingsOpen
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
  const guideShown =
    !tutorialActive &&
    !offerTutorial &&
    (guide === 'open' || (guide === 'auto' && !settingsOpen && handAway && handAwayLong))
  // The tools go on the side of the screen where the drawing hand appears,
  // so it can reach them without crossing the body. Settings open on the other side.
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

  // After each clear, a way back for a few seconds. Clears from before this
  // screen opened are not announced again.
  const announcedInkClears = useRef(inkClears)
  useEffect(() => {
    if (inkClears <= announcedInkClears.current) return
    announcedInkClears.current = inkClears
    showToast('Canvas cleared.', { action: { label: 'Undo', icon: 'undo', run: () => useInk.getState().undo() } })
  }, [inkClears])
  const announcedTextClears = useRef(textClears)
  useEffect(() => {
    if (textClears <= announcedTextClears.current) return
    announcedTextClears.current = textClears
    showToast('Text cleared.', { action: { label: 'Undo', icon: 'undo', run: () => useWriting.getState().undoClear() } })
  }, [textClears])

  const closeSettings = useCallback(() => {
    setSettingsOpen(false)
    settingsButtonRef.current?.focus()
  }, [])

  const startTutorial = useCallback(() => {
    setSettingsOpen(false)
    setFlyout(null)
    setGuide('closed')
    useTutorial.getState().start(useSettings.getState().mode)
    useSettings.getState().setMode('draw')
  }, [])
  const finishTutorial = useCallback(() => {
    const { returnTo } = useTutorial.getState()
    useTutorial.getState().stop()
    useSettings.getState().setTutorialSeen(true)
    useSettings.getState().setMode(returnTo)
  }, [])
  // Leaving the workspace ends the tutorial; its practice lines are not kept.
  useEffect(() => () => useTutorial.getState().stop(), [])

  // Read by the key handler without re-adding it.
  const settingsOpenRef = useRef(settingsOpen)
  const fullscreenRef = useRef(fullscreen)
  useEffect(() => {
    settingsOpenRef.current = settingsOpen
    fullscreenRef.current = fullscreen
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      const settings = useSettings.getState()
      const tutorial = useTutorial.getState().active
      const key = event.key.toLowerCase()
      const command = event.ctrlKey || event.metaKey
      // Ctrl+S saves the drawing, never the web page.
      if (command && !event.altKey && key === 's') {
        event.preventDefault()
        if (settings.mode === 'draw' && !tutorial) void saveDrawingAndTell()
        return
      }
      if (key === 'escape') {
        setFlyout(null)
        setGuide((g) => (g === 'open' ? 'closed' : g))
        if (settingsOpenRef.current) closeSettings()
        return
      }
      if (isTypingTarget(event.target) || inNoShortcutZone(event.target)) return
      if (command && !event.altKey && (key === 'z' || key === 'y')) {
        if (settings.mode !== 'draw' || tutorial) return
        event.preventDefault()
        const ink = useInk.getState()
        if (key === 'y' || event.shiftKey) ink.redo()
        else ink.undo()
        return
      }
      if (command || event.altKey) return
      if (key === 'f') {
        if (fullscreenRef.current.supported) fullscreenRef.current.toggle()
        return
      }
      // During the tutorial, the hand does everything.
      if (tutorial) return
      if (key === 'w') {
        settings.setMode(settings.mode === 'write' ? 'draw' : 'write')
        setFlyout(null)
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
  }, [readerRef, closeSettings])

  const stageClass = [
    'stage',
    mirrored && 'stage--mirrored',
    live && 'stage--live',
    !cameraPicture && `stage--plain stage--${plainBackground}`,
    tracking.boost.phase === 'on' && 'stage--boosted',
  ]
    .filter(Boolean)
    .join(' ')

  // Messages, the tutorial and the side tools are placed under the top bar,
  // which takes more rows on narrow screens. The box to write in fits between
  // it and the panels along the bottom.
  useEffect(() => {
    const topbar = topbarRef.current
    const dock = dockRef.current
    const workspace = workspaceRef.current
    if (!topbar || !dock || !workspace) return
    const observer = new ResizeObserver(() => {
      workspace.style.setProperty('--topbar-height', `${topbar.offsetHeight}px`)
      workspace.style.setProperty('--dock-height', `${dockSpace(dock, workspace)}px`)
    })
    observer.observe(topbar)
    observer.observe(dock)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={workspaceRef} className={`workspace workspace--${mode}`}>
      <div className={stageClass} aria-hidden="true">
        <video ref={videoRef} className="stage__video" muted playsInline autoPlay />
        {/* The camera picture after the low-light boost, when it is on. */}
        <canvas ref={boostRef} className="stage__boost" />
        {/* Under the ink, so the letter's lines are drawn over it. */}
        {live && writing && !tutorialActive && <WritingBox reader={reader.state} />}
        <canvas ref={inkRef} className="stage__ink" />
        <canvas ref={overlayRef} className="stage__overlay" />
      </div>

      <header ref={topbarRef} className="topbar">
        <a className="btn btn--ghost glass" href="#/" aria-label="Back to home">
          <ArrowLeft size={20} aria-hidden="true" />
          <span className="btn__label">Home</span>
        </a>
        <h1 ref={headingRef} tabIndex={-1} className="sr-only">
          {writing ? 'Air writing workspace' : 'Air drawing workspace'}
        </h1>
        {!tutorialActive && <ModeSwitch />}
        <div className="topbar__status">
          <StatusPill status={status} />
        </div>
        <div className="topbar__tools">
          {live && !writing && !tutorialActive && <FileActions flyout={flyout} onFlyout={setFlyout} guard={guard} />}
          {/* On laptop screens these show only their icons, and their names
              appear as tooltips (Workspace.css). */}
          <a className="btn btn--ghost glass" href="#/gallery" {...pressable}>
            <Images size={20} aria-hidden="true" />
            <span className="btn__label">Gallery</span>
          </a>
          {live && (
            <button
              type="button"
              className="btn btn--ghost glass toggle topbar__wide-only"
              {...pressable}
              aria-pressed={cameraPicture}
              onClick={() => setCameraPicture(!cameraPicture)}
            >
              {cameraPicture ? <Video size={20} aria-hidden="true" /> : <VideoOff size={20} aria-hidden="true" />}
              <span className="btn__label">Camera picture</span>
            </button>
          )}
          {live && !tutorialActive && (
            <button
              type="button"
              className="btn btn--ghost glass toggle"
              {...pressable}
              aria-expanded={guideShown}
              aria-controls={guideShown ? 'gesture-guide' : undefined}
              onClick={() => setGuide(guideShown ? 'closed' : 'open')}
            >
              <CircleQuestionMark size={20} aria-hidden="true" />
              <span className="btn__label">Help</span>
            </button>
          )}
          <button
            ref={settingsButtonRef}
            type="button"
            className="btn btn--ghost glass toggle"
            {...pressable}
            aria-expanded={settingsOpen}
            aria-controls={settingsOpen ? 'settings-panel' : undefined}
            onClick={() => (settingsOpen ? closeSettings() : setSettingsOpen(true))}
          >
            <Settings size={20} aria-hidden="true" />
            <span className="btn__label">Settings</span>
          </button>
          {/* Browsers allow full screen only after a click or a key press, so
              this button cannot be pressed by pointing. */}
          {fullscreen.supported && (
            <button
              type="button"
              className="btn btn--ghost glass toggle topbar__fullscreen topbar__wide-only"
              aria-pressed={fullscreen.active}
              aria-keyshortcuts="F"
              onClick={fullscreen.toggle}
            >
              {fullscreen.active ? <Minimize size={20} aria-hidden="true" /> : <Maximize size={20} aria-hidden="true" />}
              <span className="btn__label btn__label--tip">
                Full screen <kbd aria-hidden="true">F</kbd>
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Next after the top bar in the page, as its Settings button opens it. */}
      {settingsOpen && (
        <SettingsPanel
          side={toolbarSide === 'right' ? 'left' : 'right'}
          cameras={camera.cameras}
          activeCameraId={camera.activeId}
          onSelectCamera={camera.selectCamera}
          boost={tracking.boost}
          onStartTutorial={startTutorial}
          onClose={closeSettings}
        />
      )}

      <main>
        {live && writing && !tutorialActive && <GuessChips />}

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

        {/* Under the top bar: messages, and the hand tutorial. Up here its
            buttons are easy to point at, as the hand stays in the camera's
            view below them. */}
        <div className="coach">
          <ToastHost placement="inline" />
          {ready && tutorialActive && <Tutorial status={air.status} onFinish={finishTutorial} />}
          {offerTutorial && (
            <TutorialOffer onStart={startTutorial} onDismiss={() => useSettings.getState().setTutorialSeen(true)} />
          )}
        </div>

        {/* Stacked along the bottom, so nothing covers anything else. On wide
            screens the drawing tools leave it for the side of the drawing hand. */}
        <div ref={dockRef} className={`dock dock--tools-${toolbarSide}`}>
          {guideShown && (
            <GestureGuide mode={mode} onClose={() => setGuide('closed')} onStartTutorial={startTutorial} />
          )}
          {live && !writing && !tutorialActive && <Toolbar flyout={flyout} onFlyout={setFlyout} side={toolbarSide} />}
          {live && writing && !tutorialActive && <WritingTools side={toolbarSide} readerRef={reader.readerRef} />}
          {live && (
            <MetricsHud
              metrics={tracking.metrics}
              engine={tracking.tracker.phase === 'ready' ? tracking.tracker : null}
              measurement={tracking.measurement}
              onMeasure={tracking.startMeasurement}
              onClearMeasurement={tracking.clearMeasurement}
            />
          )}
          {live && writing && !tutorialActive && <WritingPanel reader={reader.state} onRetry={reader.retry} />}
        </div>
      </main>

      {/* Dialogs open here: above the page, under the hand overlay. */}
      <div id={DIALOG_ROOT_ID} />
      {dialog}
    </div>
  )
}

/**
 * How far up from the bottom edge the panels along the bottom reach in the
 * middle of the screen, where the box to write in is. Panels off to a side
 * leave the middle free. The gesture guide is left out: it shows only for a
 * while, over the box, which should not move for it.
 */
function dockSpace(dock: HTMLElement, workspace: HTMLElement): number {
  const area = workspace.getBoundingClientRect()
  const middle = area.left + area.width / 2
  let top = area.bottom
  for (const child of dock.children) {
    if (child.classList.contains('guide')) continue
    const rect = child.getBoundingClientRect()
    if (rect.height > 0 && rect.left <= middle && rect.right >= middle) top = Math.min(top, rect.top)
  }
  return Math.round(area.bottom - top)
}

/** Keys typed into a form field are not shortcuts. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)
}

/** Panels with their own controls, such as Settings, and dialogs, keep their keys. */
function inNoShortcutZone(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[data-no-shortcuts], [role="alertdialog"]') !== null
}

/** Elements that Space presses. */
function isPressable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a[href], summary, [role="button"]') !== null
}
