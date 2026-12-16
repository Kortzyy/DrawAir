import { Images, RefreshCw, Undo2, X } from 'lucide-react'
import { useEffect } from 'react'
import { commandConfig } from '../config/drawair.config.ts'
import { DWELL_ATTRIBUTE } from '../interaction/dwellAttribute.ts'
import { useToast } from './toastStore.ts'
import './Toast.css'

/** Buttons here can also be pressed by pointing at them with two fingers. */
const pressable = { [DWELL_ATTRIBUTE]: '' }

/**
 * Shows the current message for a few seconds. The region stays in the page,
 * so screen readers announce each new message. `inline` leaves the placing to
 * the parent, as in the workspace, where messages sit above the tutorial.
 */
export function ToastHost({ placement }: { placement: 'bottom' | 'inline' }) {
  const toast = useToast((s) => s.toast)
  const dismiss = useToast((s) => s.dismiss)

  useEffect(() => {
    if (!toast || toast.persist) return
    const timer = window.setTimeout(() => dismiss(toast.id), commandConfig.toastMs)
    return () => window.clearTimeout(timer)
  }, [toast, dismiss])

  // A message belongs to the screen it appeared on, unless it is meant to stay.
  useEffect(
    () => () => {
      const current = useToast.getState().toast
      if (current && !current.persist) useToast.getState().dismiss(current.id)
    },
    [],
  )

  const action = toast?.action
  const ActionIcon = action?.icon === 'undo' ? Undo2 : action?.icon === 'refresh' ? RefreshCw : Images
  return (
    <div className={`toast-host toast-host--${placement}`} role="status">
      {toast && (
        <div key={toast.id} className={`toast glass${toast.tone === 'error' ? ' toast--error' : ''}`}>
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
      )}
    </div>
  )
}
