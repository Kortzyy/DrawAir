// Connects the per-frame AirController to the page: the ink canvas, the
// drawing store, the settings and the buttons that can be pressed by pointing.

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { dwellConfig } from '../config/drawair.config.ts'
import { InkRenderer } from '../drawing/InkRenderer.ts'
import { useInk } from '../drawing/inkStore.ts'
import { sizeShare, useSettings } from '../state/settingsStore.ts'
import type { FrameHandler } from '../vision/useHandTracking.ts'
import { AirController, type PenStatus } from './airController.ts'

/** Buttons that can be pressed by holding the pointer on them carry this attribute. */
export const DWELL_ATTRIBUTE = 'data-dwell'
/** Class added to the button under the pointer, for its hover look. */
export const POINTED_CLASS = 'is-pointed'

interface Options {
  inkCanvasRef: RefObject<HTMLCanvasElement | null>
  /** True while the camera is live. */
  active: boolean
  onStatus?: (status: PenStatus) => void
}

export interface AirDrawing {
  onFrame: FrameHandler
  status: PenStatus
}

export function useAirDrawing({ inkCanvasRef, active, onStatus }: Options): AirDrawing {
  const [status, setStatus] = useState<PenStatus>({ mode: 'none' })
  const controllerRef = useRef<AirController<HTMLElement> | null>(null)
  const inkRef = useRef<InkRenderer | null>(null)
  const onStatusRef = useRef(onStatus)
  useEffect(() => {
    onStatusRef.current = onStatus
  }, [onStatus])

  useEffect(() => {
    const canvas = inkCanvasRef.current
    if (!canvas) return
    const ink = new InkRenderer(canvas)
    ink.setDocument(useInk.getState().history.present)
    const unsubscribe = useInk.subscribe((state) => ink.setDocument(state.history.present))

    let pointed: HTMLElement | null = null
    const controller = new AirController<HTMLElement>({
      settings: () => {
        const s = useSettings.getState()
        return { penHand: s.penHand, tool: useInk.getState().tool, color: s.inkColor, sizeShare: sizeShare(s.brushSize) }
      },
      document: () => useInk.getState().history.present,
      commitStroke: (stroke, artboard) => useInk.getState().commitStroke(stroke, artboard),
      clearCanvas: () => useInk.getState().clear(),
      hitTest: (x, y) => {
        const rect = canvas.getBoundingClientRect()
        return dwellTargetAt(rect.left + x, rect.top + y)
      },
      press: (target) => target.click(),
      highlight: (target) => {
        pointed?.classList.remove(POINTED_CLASS)
        target?.classList.add(POINTED_CLASS)
        pointed = target
      },
      onStatus: (next) => {
        setStatus(next)
        onStatusRef.current?.(next)
      },
    })
    controllerRef.current = controller
    inkRef.current = ink

    return () => {
      controller.release()
      controllerRef.current = null
      inkRef.current = null
      pointed?.classList.remove(POINTED_CLASS)
      unsubscribe()
      ink.dispose()
    }
  }, [inkCanvasRef])

  // The camera stopped: finish the line in progress.
  useEffect(() => {
    if (!active) controllerRef.current?.release()
  }, [active])

  const onFrame = useCallback<FrameHandler>((hands, frame) => {
    const controller = controllerRef.current
    if (!controller) return null
    const out = controller.update({ hands, ...frame })
    inkRef.current?.setActive(out.activeStroke, out.artboard)
    return out.pen
  }, [])

  return { onFrame, status }
}

/** The pressable button at a point on the page, allowing a few pixels of slack. */
function dwellTargetAt(x: number, y: number): HTMLElement | null {
  const s = dwellConfig.hitSlopPx
  const probes: Array<[number, number]> = [
    [x, y],
    [x - s, y],
    [x + s, y],
    [x, y - s],
    [x, y + s],
  ]
  for (const [px, py] of probes) {
    const el = document.elementFromPoint(px, py)?.closest<HTMLElement>(`[${DWELL_ATTRIBUTE}]`)
    if (el && !el.matches(':disabled')) return el
  }
  return null
}
