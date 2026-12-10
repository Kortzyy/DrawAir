import { ArrowLeft, Camera, CameraOff, CircleExclamationPoint, LoaderCircle, Lock, RefreshCw } from 'lucide-react'
import type { CameraErrorKind } from '../../camera/camera.ts'
import type { CameraState } from '../../camera/useCamera.ts'

interface ErrorCopy {
  title: string
  help: string
  /** Whether pressing Try again can fix it without leaving the page. */
  retry: boolean
}

const errorCopy: Record<CameraErrorKind, ErrorCopy> = {
  'permission-denied': {
    title: 'Camera access is blocked',
    help: 'Your browser is blocking the camera for this site. Click the camera or lock icon in the address bar, set Camera to Allow, then press Try again.',
    retry: true,
  },
  'not-found': {
    title: 'No camera found',
    help: 'Connect a webcam, or check that it is switched on, then press Try again.',
    retry: true,
  },
  'in-use': {
    title: 'Your camera is busy',
    help: 'Another app or browser tab is using the camera. Close it (a video call, for example), then press Try again.',
    retry: true,
  },
  'device-gone': {
    title: 'The camera disconnected',
    help: 'The camera stopped or was unplugged. Reconnect it, then press Try again.',
    retry: true,
  },
  'insecure-context': {
    title: 'A secure connection is needed',
    help: 'Browsers only allow the camera on secure pages. Open DrawAir from its https:// address.',
    retry: false,
  },
  unsupported: {
    title: 'This browser cannot use a camera',
    help: 'Open DrawAir in an up-to-date version of Chrome, Edge, Firefox or Safari.',
    retry: false,
  },
  unknown: {
    title: 'The camera did not start',
    help: 'Something unexpected stopped the camera. Press Try again, or reload the page.',
    retry: true,
  },
}

interface Props {
  state: Exclude<CameraState, { phase: 'live' }>
  onStart: () => void
}

/** Explains the camera step and any problem with it, with a way forward for each. */
export function CameraPanel({ state, onStart }: Props) {
  if (state.phase === 'checking' || state.phase === 'starting') {
    return (
      <section className="panel glass" aria-labelledby="camera-panel-title" aria-busy="true">
        <LoaderCircle className="panel__icon spin" size={32} aria-hidden="true" />
        <h2 id="camera-panel-title">{state.phase === 'checking' ? 'Checking your camera' : 'Starting your camera'}</h2>
        {state.phase === 'starting' && <p>If your browser asks to use the camera, choose Allow.</p>}
      </section>
    )
  }

  if (state.phase === 'needs-permission') {
    return (
      <section className="panel glass" aria-labelledby="camera-panel-title">
        <Camera className="panel__icon" size={32} aria-hidden="true" />
        <h2 id="camera-panel-title">Turn on your camera</h2>
        <p>DrawAir needs your webcam to see your hands. The video is analysed on this device and is never uploaded.</p>
        <div className="panel__actions">
          <button type="button" className="btn btn--primary btn--lg" onClick={onStart}>
            <Camera size={20} aria-hidden="true" />
            Turn on camera
          </button>
        </div>
        <p className="panel__note">
          <Lock size={14} aria-hidden="true" /> Your browser will ask for permission first.
        </p>
      </section>
    )
  }

  const copy = errorCopy[state.kind]
  const Icon = state.kind === 'permission-denied' || state.kind === 'not-found' ? CameraOff : CircleExclamationPoint
  return (
    <section className="panel panel--error glass" role="alert" aria-labelledby="camera-panel-title">
      <Icon className="panel__icon" size={32} aria-hidden="true" />
      <h2 id="camera-panel-title">{copy.title}</h2>
      <p>{copy.help}</p>
      {state.kind === 'unknown' && state.detail && <p className="panel__detail">{state.detail}</p>}
      <div className="panel__actions">
        {copy.retry && (
          <button type="button" className="btn btn--primary" onClick={onStart}>
            <RefreshCw size={18} aria-hidden="true" />
            Try again
          </button>
        )}
        <a className="btn btn--ghost" href="#/">
          <ArrowLeft size={18} aria-hidden="true" />
          Back to home
        </a>
      </div>
    </section>
  )
}
