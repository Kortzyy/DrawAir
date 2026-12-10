// Turns the webcam on and off for the workspace and reports what is happening,
// so the screen can explain every state: asking, starting, live or a problem.

import { type RefObject, useCallback, useEffect, useState } from 'react'
import { useSettings } from '../state/settingsStore.ts'
import {
  type CameraDevice,
  type CameraErrorKind,
  type CameraPermission,
  cameraSupport,
  classifyCameraError,
  listCameras,
  openCamera,
  queryCameraPermission,
  stopStream,
} from './camera.ts'

export type CameraState =
  | { phase: 'checking' }
  | { phase: 'needs-permission' }
  | { phase: 'starting' }
  | { phase: 'live' }
  | { phase: 'error'; kind: CameraErrorKind; detail?: string }

export interface Camera {
  state: CameraState
  /** Cameras the browser lists. Names appear once permission is granted. */
  cameras: CameraDevice[]
  /** The camera in use, when live. */
  activeId: string | null
  /** Asks for permission (if needed) and starts the camera, or tries again after a problem. */
  start: () => void
  selectCamera: (deviceId: string) => void
}

/** What happened to one attempt at opening the camera. */
interface Outcome {
  key: string
  state: Extract<CameraState, { phase: 'live' | 'error' }>
  activeId: string | null
}

export function useCamera(videoRef: RefObject<HTMLVideoElement | null>): Camera {
  const savedId = useSettings((s) => s.cameraId)
  const setSavedId = useSettings((s) => s.setCameraId)
  const [unsupported] = useState(cameraSupport)
  const [permission, setPermission] = useState<CameraPermission | null>(null)
  const [wanted, setWanted] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [cameras, setCameras] = useState<CameraDevice[]>([])

  // Check, without prompting, whether permission was already given or refused.
  useEffect(() => {
    if (unsupported) return
    let cancelled = false
    void queryCameraPermission().then((result) => {
      if (!cancelled) setPermission(result)
    })
    return () => {
      cancelled = true
    }
  }, [unsupported])

  // Open straight away if permission was given on an earlier visit.
  const shouldOpen = !unsupported && (wanted || permission === 'granted')
  // Each attempt (a retry or another camera) has its own key, so a slow,
  // outdated attempt can never overwrite the state of the current one.
  const attemptKey = `${savedId ?? 'default'}#${attempt}`

  useEffect(() => {
    const video = videoRef.current
    if (!shouldOpen || !video) return
    const key = attemptKey
    let cancelled = false
    let stream: MediaStream | null = null
    const fail = (kind: CameraErrorKind, error?: unknown) =>
      setOutcome({
        key,
        state: { phase: 'error', kind, detail: error instanceof Error ? error.message : undefined },
        activeId: null,
      })
    const onEnded = () => {
      if (!cancelled) fail('device-gone')
    }

    void (async () => {
      try {
        stream = await openCamera(savedId)
      } catch (error) {
        if (cancelled) return
        const kind = classifyCameraError(error)
        if (savedId && (kind === 'device-gone' || kind === 'not-found')) {
          // The saved camera is unplugged: forget it and use the default one.
          setSavedId(null)
          return
        }
        fail(kind, error)
        return
      }
      if (cancelled) {
        stopStream(stream)
        return
      }
      const track = stream.getVideoTracks()[0]
      track?.addEventListener('ended', onEnded)
      video.srcObject = stream
      try {
        await video.play()
      } catch (error) {
        // play() is interrupted when the camera is switched again; that is fine.
        if (!cancelled) fail('unknown', error)
        return
      }
      if (cancelled) return
      setOutcome({ key, state: { phase: 'live' }, activeId: track?.getSettings().deviceId ?? null })
      const found = await listCameras().catch(() => [])
      if (!cancelled) setCameras(found)
    })()

    return () => {
      cancelled = true
      if (stream) {
        stream.getVideoTracks().forEach((t) => t.removeEventListener('ended', onEnded))
        stopStream(stream)
        if (video.srcObject === stream) video.srcObject = null
      }
    }
  }, [shouldOpen, attemptKey, savedId, videoRef, setSavedId])

  const current = outcome?.key === attemptKey ? outcome : null
  const state = deriveState(unsupported, permission, shouldOpen, current)
  const live = state.phase === 'live'

  // Keep the camera list current when cameras are plugged in or out.
  useEffect(() => {
    if (!live || !navigator.mediaDevices?.addEventListener) return
    const refresh = () => {
      void listCameras()
        .then(setCameras)
        .catch(() => setCameras([]))
    }
    navigator.mediaDevices.addEventListener('devicechange', refresh)
    return () => navigator.mediaDevices.removeEventListener('devicechange', refresh)
  }, [live])

  const start = useCallback(() => {
    setWanted(true)
    setAttempt((n) => n + 1)
  }, [])

  const selectCamera = useCallback((deviceId: string) => setSavedId(deviceId), [setSavedId])

  return { state, cameras, activeId: live ? (current?.activeId ?? null) : null, start, selectCamera }
}

function deriveState(
  unsupported: CameraErrorKind | null,
  permission: CameraPermission | null,
  shouldOpen: boolean,
  current: Outcome | null,
): CameraState {
  if (unsupported) return { phase: 'error', kind: unsupported }
  if (!shouldOpen) {
    if (permission === null) return { phase: 'checking' }
    if (permission === 'denied') return { phase: 'error', kind: 'permission-denied' }
    return { phase: 'needs-permission' }
  }
  return current ? current.state : { phase: 'starting' }
}
