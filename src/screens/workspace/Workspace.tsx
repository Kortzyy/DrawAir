import { ArrowLeft, ArrowLeftRight, CircleExclamationPoint, Hand, RefreshCw, Video } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useCamera } from '../../camera/useCamera.ts'
import { useInk } from '../../drawing/inkStore.ts'
import type { PenStatus } from '../../interaction/airController.ts'
import { useAirDrawing } from '../../interaction/useAirDrawing.ts'
import { useSettings } from '../../state/settingsStore.ts'
import { useHandTracking } from '../../vision/useHandTracking.ts'
import { CameraPanel } from './CameraPanel.tsx'
import { GestureGuide } from './GestureGuide.tsx'
import { MetricsHud } from './MetricsHud.tsx'
import { StatusPill } from './StatusPill.tsx'
import { type Flyout, Toolbar } from './Toolbar.tsx'
import { UndoToast } from './UndoToast.tsx'
import { workspaceStatus } from './status.ts'
import './Workspace.css'

export default function Workspace() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const inkRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const mirrored = useSettings((s) => s.mirrored)
  const setMirrored = useSettings((s) => s.setMirrored)
  const penHand = useSettings((s) => s.penHand)
  const setPenHand = useSettings((s) => s.setPenHand)
  const [flyout, setFlyout] = useState<Flyout>(null)

  const camera = useCamera(videoRef)
  const live = camera.state.phase === 'live'
  // Starting a line closes an open color or size list.
  const onPenStatus = useCallback((pen: PenStatus) => {
    if (pen.mode === 'draw') setFlyout(null)
  }, [])
  const air = useAirDrawing({ inkCanvasRef: inkRef, active: live, onStatus: onPenStatus })
  const tracking = useHandTracking({ videoRef, canvasRef: overlayRef, active: live, mirrored, onFrame: air.onFrame })
  const status = workspaceStatus(camera.state, tracking.tracker, tracking.handCount, air.status)
  const ready = live && tracking.tracker.phase === 'ready'

  useEffect(() => {
    document.title = 'Workspace · DrawAir'
    headingRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTypingTarget(event.target)) return
      const ink = useInk.getState()
      const key = event.key.toLowerCase()
      const command = event.ctrlKey || event.metaKey
      if (command && !event.altKey && (key === 'z' || key === 'y')) {
        event.preventDefault()
        if (key === 'y' || event.shiftKey) ink.redo()
        else ink.undo()
        return
      }
      if (command || event.altKey) return
      if (key === 'b') ink.setTool('brush')
      else if (key === 'e') ink.setTool('eraser')
      else if (key === 'escape') setFlyout(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="workspace">
      <div className={`stage${mirrored ? ' stage--mirrored' : ''}${live ? ' stage--live' : ''}`} aria-hidden="true">
        <video ref={videoRef} className="stage__video" muted playsInline autoPlay />
        <canvas ref={inkRef} className="stage__ink" />
        <canvas ref={overlayRef} className="stage__overlay" />
      </div>

      <header className="topbar">
        <a className="btn btn--ghost glass" href="#/" aria-label="Back to home">
          <ArrowLeft size={20} aria-hidden="true" />
          <span className="btn__label">Home</span>
        </a>
        <h1 ref={headingRef} tabIndex={-1} className="sr-only">
          Air drawing workspace
        </h1>
        <StatusPill status={status} />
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
        </div>
      </header>

      {live && <Toolbar flyout={flyout} onFlyout={setFlyout} />}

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

      {ready && tracking.handCount === 0 && air.status.mode === 'none' && <GestureGuide />}

      <UndoToast />

      {live && (
        <MetricsHud
          metrics={tracking.metrics}
          engine={tracking.tracker.phase === 'ready' ? tracking.tracker : null}
        />
      )}
    </div>
  )
}

/** Keys typed into a form field are not shortcuts. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)
}
