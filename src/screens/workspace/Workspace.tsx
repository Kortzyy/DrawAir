import { ArrowLeft, ArrowLeftRight, CircleExclamationPoint, RefreshCw, Video } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useCamera } from '../../camera/useCamera.ts'
import { useSettings } from '../../state/settingsStore.ts'
import { useHandTracking } from '../../vision/useHandTracking.ts'
import { CameraPanel } from './CameraPanel.tsx'
import { MetricsHud } from './MetricsHud.tsx'
import { StatusPill } from './StatusPill.tsx'
import { workspaceStatus } from './status.ts'
import './Workspace.css'

export default function Workspace() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const mirrored = useSettings((s) => s.mirrored)
  const setMirrored = useSettings((s) => s.setMirrored)

  const camera = useCamera(videoRef)
  const live = camera.state.phase === 'live'
  const tracking = useHandTracking({ videoRef, canvasRef, active: live, mirrored })
  const status = workspaceStatus(camera.state, tracking.tracker, tracking.handCount)

  useEffect(() => {
    document.title = 'Workspace · DrawAir'
    headingRef.current?.focus()
  }, [])

  return (
    <div className="workspace">
      <div className={`stage${mirrored ? ' stage--mirrored' : ''}${live ? ' stage--live' : ''}`} aria-hidden="true">
        <video ref={videoRef} className="stage__video" muted playsInline autoPlay />
        <canvas ref={canvasRef} className="stage__overlay" />
      </div>

      <header className="topbar">
        <a className="btn btn--ghost glass" href="#/" aria-label="Back to home">
          <ArrowLeft size={20} aria-hidden="true" />
          <span className="btn__label">Home</span>
        </a>
        <h1 ref={headingRef} tabIndex={-1} className="sr-only">
          Hand tracking workspace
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

      {live && tracking.tracker.phase === 'ready' && tracking.handCount === 0 && (
        <p className="hint glass">Hold up one or both hands, about an arm’s length from the camera.</p>
      )}

      {live && (
        <MetricsHud
          metrics={tracking.metrics}
          engine={tracking.tracker.phase === 'ready' ? tracking.tracker : null}
        />
      )}
    </div>
  )
}
