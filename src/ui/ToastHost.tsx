import { Images, RefreshCw, Undo2, X } from 'lucide-react'
import { type AnimationEvent, type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { commandConfig } from '../config/drawair.config.ts'
import { DWELL_ATTRIBUTE, POINTED_CLASS } from '../interaction/dwellAttribute.ts'
import { PausableTimer } from './pausableTimer.ts'
import { type Toast, useToast } from './toastStore.ts'
import './Toast.css'

/** Buttons here can also be pressed by pointing at them with two fingers. */
const pressable = { [DWELL_ATTRIBUTE]: '' }

/** A message stays at least this long after the mouse, a hand or the keyboard leaves it. */
const AFTER_HOLD_MS = 2000

/** Removes a leaving message even if its fade-out never ends, as in a hidden tab. */
const LEAVE_FALLBACK_MS = 400

/**
 * Shows the current message for a few seconds, and longer while it is being
 * used. The region stays in the page, so screen readers announce each new
 * message. `inline` leaves the placing to the parent, as in the workspace,
 * where messages sit above the tutorial.
 */
export function ToastHost({ placement }: { placement: 'bottom' | 'inline' }) {
  const toast = useToast((s) => s.toast)
  // A dismissed message stays on screen while it fades out.
  const [leaving, setLeaving] = useState<Toast | null>(null)
  const [previous, setPrevious] = useState(toast)
  if (toast !== previous) {
    setPrevious(toast)
    setLeaving(toast === null ? previous : null)
  }
  const onGone = useCallback(() => setLeaving(null), [])

  // A message belongs to the screen it appeared on, unless it is meant to stay.
  useEffect(
    () => () => {
      const current = useToast.getState().toast
      if (current && !current.persist) useToast.getState().dismiss(current.id)
    },
    [],
  )

  const shown = toast ?? leaving
  return (
    <div className={`toast-host toast-host--${placement}`} role="status">
      {shown && <ToastCard key={shown.id} toast={shown} leaving={toast === null} onGone={onGone} />}
    </div>
  )
}

interface CardProps {
  toast: Toast
  /** Dismissed, and fading out. */
  leaving: boolean
  /** Called when it has faded out. */
  onGone: () => void
}

function ToastCard({ toast, leaving, onGone }: CardProps) {
  const dismiss = useToast((s) => s.dismiss)
  const cardRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<PausableTimer | null>(null)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const pointed = usePointedWithin(cardRef)
  // Being read or used: the mouse is on it, a button in it has focus, or a
  // hand points at one of its buttons.
  const held = hovered || focused || pointed

  useEffect(() => {
    if (toast.persist || leaving) return
    const timer = new PausableTimer(() => dismiss(toast.id), commandConfig.toastMs, AFTER_HOLD_MS)
    timerRef.current = timer
    return () => {
      timer.cancel()
      timerRef.current = null
    }
  }, [toast, leaving, dismiss])

  useEffect(() => {
    if (held) timerRef.current?.pause()
    else timerRef.current?.resume()
  }, [held, toast, leaving])

  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(onGone, LEAVE_FALLBACK_MS)
    return () => window.clearTimeout(timer)
  }, [leaving, onGone])

  const onAnimationEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (leaving && event.target === event.currentTarget && event.animationName === 'toast-leave') onGone()
  }

  const action = toast.action
  const ActionIcon = action?.icon === 'undo' ? Undo2 : action?.icon === 'refresh' ? RefreshCw : Images
  const className = ['toast', 'glass', toast.tone === 'error' && 'toast--error', leaving && 'toast--leaving']
    .filter(Boolean)
    .join(' ')
  return (
    <div
      ref={cardRef}
      className={className}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false)
      }}
      onAnimationEnd={onAnimationEnd}
    >
      <span className="toast__text">{toast.text}</span>
      {action?.href && (
        <a className="btn btn--ghost toast__action" href={action.href} {...pressable}>
          <ActionIcon size={18} aria-hidden="true" />
          {action.label}
        </a>
      )}
      {action?.run && (
        <button
          type="button"
          className="btn btn--ghost toast__action"
          {...pressable}
          onClick={() => {
            action.run?.()
            dismiss(toast.id)
          }}
        >
          <ActionIcon size={18} aria-hidden="true" />
          {action.label}
        </button>
      )}
      <button
        type="button"
        className="icon-btn toast__close"
        {...pressable}
        aria-label="Dismiss"
        onClick={() => dismiss(toast.id)}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  )
}

/** Whether a hand is pointing at a button inside the element. */
function usePointedWithin(ref: RefObject<HTMLElement | null>): boolean {
  const [pointed, setPointed] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const update = () => setPointed(element.querySelector(`.${POINTED_CLASS}`) !== null)
    const observer = new MutationObserver(update)
    observer.observe(element, { subtree: true, attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [ref])
  return pointed
}
