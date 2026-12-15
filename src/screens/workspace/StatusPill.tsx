import {
  CircleExclamationPoint,
  Eraser,
  Hand,
  HandFist,
  LoaderCircle,
  MousePointer2,
  Pencil,
  PenLine,
  ScanEye,
  VideoOff,
} from 'lucide-react'
import type { StatusIcon, WorkspaceStatus } from './status.ts'

const icons: Record<StatusIcon, typeof Hand> = {
  loading: LoaderCircle,
  'camera-off': VideoOff,
  alert: CircleExclamationPoint,
  hand: Hand,
  tracking: ScanEye,
  draw: Pencil,
  write: PenLine,
  erase: Eraser,
  select: MousePointer2,
  pause: Hand,
  fist: HandFist,
}

/** Announced politely to screen readers whenever it changes. */
export function StatusPill({ status }: { status: WorkspaceStatus }) {
  const Icon = icons[status.icon]
  return (
    <p className={`status-pill glass status-pill--${status.tone}`} role="status">
      <Icon size={18} aria-hidden="true" className={status.icon === 'loading' ? 'spin' : undefined} />
      <span>{status.text}</span>
    </p>
  )
}
