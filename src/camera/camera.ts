// Webcam access through the browser's MediaDevices API (getUserMedia).
// Video frames stay in the browser: nothing here sends them anywhere.

import { cameraConfig } from '../config/drawair.config.ts'

export type CameraErrorKind =
  | 'insecure-context'
  | 'unsupported'
  | 'permission-denied'
  | 'not-found'
  | 'in-use'
  | 'device-gone'
  | 'unknown'

export class CameraError extends Error {
  readonly kind: CameraErrorKind

  constructor(kind: CameraErrorKind, message?: string) {
    super(message ?? kind)
    this.name = 'CameraError'
    this.kind = kind
  }
}

export interface CameraDevice {
  deviceId: string
  label: string
}

export type CameraPermission = 'granted' | 'denied' | 'prompt' | 'unknown'

/** Maps the browser's getUserMedia errors to the cases the UI explains. */
export function classifyCameraError(error: unknown): CameraErrorKind {
  if (error instanceof CameraError) return error.kind
  const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : ''
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'permission-denied'
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'not-found'
    case 'NotReadableError':
    case 'TrackStartError':
      return 'in-use'
    case 'OverconstrainedError':
      return 'device-gone'
    case 'SecurityError':
      return 'insecure-context'
    case 'NotSupportedError':
      return 'unsupported'
    default:
      return 'unknown'
  }
}

export function cameraSupport(): CameraErrorKind | null {
  if (typeof window !== 'undefined' && !window.isSecureContext) return 'insecure-context'
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return 'unsupported'
  return null
}

/** Opens the camera. With a deviceId, that exact camera; otherwise the front camera. */
export async function openCamera(deviceId: string | null): Promise<MediaStream> {
  const problem = cameraSupport()
  if (problem) throw new CameraError(problem)

  const video: MediaTrackConstraints = {
    width: { ideal: cameraConfig.idealWidth },
    height: { ideal: cameraConfig.idealHeight },
    frameRate: { ideal: cameraConfig.idealFrameRate },
    ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' }),
  }
  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio: false })
  } catch (error) {
    throw new CameraError(classifyCameraError(error), error instanceof Error ? error.message : undefined)
  }
}

/** Stops every track, which turns the camera light off. */
export function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop())
}

/** Lists cameras. Labels are only available after permission is granted. */
export async function listCameras(): Promise<CameraDevice[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return []
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices
    .filter((d) => d.kind === 'videoinput' && d.deviceId !== '')
    .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Camera ${i + 1}` }))
}

/** Reads the camera permission without prompting. Some browsers cannot tell. */
export async function queryCameraPermission(): Promise<CameraPermission> {
  try {
    const status = await navigator.permissions.query({ name: 'camera' as PermissionName })
    return status.state
  } catch {
    return 'unknown'
  }
}
