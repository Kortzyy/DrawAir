// Connects the per-frame AirController to the page: the ink canvas, the
// drawing and writing stores, the settings and the buttons that can be
// pressed by pointing.
//
// In Draw mode, lines go into the drawing. In Write mode they make up the
// letter being written: once the pen has stayed up for a moment, the letter
// is read and typed, and its lines disappear. During the hand tutorial they
// are practice lines, kept apart from the drawing.

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { commandConfig, dwellConfig, smoothingConfig, writingConfig } from '../config/drawair.config.ts'
import { type InkDocument, isBlank, type Stroke } from '../drawing/document.ts'
import { InkRenderer } from '../drawing/InkRenderer.ts'
import { hasUnsavedChanges, useInk } from '../drawing/inkStore.ts'
import { saveDrawingAndTell } from '../gallery/drawingFile.ts'
import type { Size } from '../mapping/viewMapping.ts'
import { sizeShare, useSettings, type WorkspaceMode } from '../state/settingsStore.ts'
import { useTutorial } from '../tutorial/tutorialStore.ts'
import type { FrameHandler } from '../vision/useHandTracking.ts'
import { LetterTimer } from '../writing/letterTimer.ts'
import { readLetter } from '../writing/readLetter.ts'
import type { LetterReader } from '../writing/recognizer.ts'
import { useWriting } from '../writing/writingStore.ts'
import { AirController, type PenSettings, type PenStatus } from './airController.ts'
import { DWELL_ATTRIBUTE, POINTED_CLASS } from './dwellAttribute.ts'


interface Options {
  inkCanvasRef: RefObject<HTMLCanvasElement | null>
  /** True while the camera is live. */
  active: boolean
  mode: WorkspaceMode
  /** The letter reader, once loaded. A finished letter waits for it. */
  readerRef: RefObject<LetterReader | null>
  onStatus?: (status: PenStatus) => void
}

export interface AirDrawing {
  onFrame: FrameHandler
  status: PenStatus
}

/** Where the pen's lines go in one mode, and what a held fist removes there. */
interface InkTarget {
  settings(): PenSettings
  document(): InkDocument
  commitStroke(stroke: Stroke, artboard: Size): void
  clear(): boolean
  canClear(): boolean
}

/** The settings every mode shares: the drawing hand, smoothing and the press time. */
function handSettings(): Pick<PenSettings, 'penHand' | 'smoothing' | 'pressMs'> {
  const s = useSettings.getState()
  return { penHand: s.penHand, smoothing: smoothingConfig[s.smoothing], pressMs: dwellConfig.pressMs[s.pressTime] }
}

const drawingTarget: InkTarget = {
  settings: () => {
    const s = useSettings.getState()
    const action = s.fistAction === 'none' ? 'clear' : s.fistAction
    return {
      ...handSettings(),
      tool: useInk.getState().tool,
      color: s.inkColor,
      sizeShare: sizeShare(s.brushSize),
      fistHoldMs: commandConfig.fistHoldMs[action],
    }
  },
  document: () => useInk.getState().history.present,
  commitStroke: (stroke, artboard) => useInk.getState().commitStroke(stroke, artboard),
  // The fist's command is chosen in Settings.
  clear: () => {
    const ink = useInk.getState()
    switch (useSettings.getState().fistAction) {
      case 'clear':
        return ink.clear()
      case 'undo':
        return ink.undo()
      case 'save':
        if (!hasUnsavedChanges(ink)) return false
        void saveDrawingAndTell()
        return true
      case 'none':
        return false
    }
  },
  canClear: () => {
    const ink = useInk.getState()
    switch (useSettings.getState().fistAction) {
      case 'clear':
        return !isBlank(ink.history.present)
      case 'undo':
        return ink.history.past.length > 0
      case 'save':
        return hasUnsavedChanges(ink)
      case 'none':
        return false
    }
  },
}

const writingTarget: InkTarget = {
  settings: () => ({
    ...handSettings(),
    tool: 'brush',
    color: writingConfig.inkColor,
    sizeShare: writingConfig.lineShare,
    fistHoldMs: writingConfig.deleteHoldMs,
  }),
  document: () => useWriting.getState().letter,
  commitStroke: (stroke, artboard) => useWriting.getState().addStroke(stroke, artboard),
  clear: () => useWriting.getState().deleteBack(),
  canClear: () => useWriting.getState().canDelete(),
}

/** During the tutorial: practice lines, which the fist clears. */
const tutorialTarget: InkTarget = {
  settings: () => ({ ...drawingTarget.settings(), tool: 'brush', fistHoldMs: commandConfig.fistHoldMs.clear }),
  document: () => useTutorial.getState().lines,
  commitStroke: (stroke, artboard) => useTutorial.getState().addLine(stroke, artboard),
  clear: () => useTutorial.getState().clearLines(),
  // The fist step works even after the practice lines are gone.
  canClear: () => true,
}

export function useAirDrawing({ inkCanvasRef, active, mode, readerRef, onStatus }: Options): AirDrawing {
  const [status, setStatus] = useState<PenStatus>({ mode: 'none' })
  const controllerRef = useRef<AirController<HTMLElement> | null>(null)
  const inkRef = useRef<InkRenderer | null>(null)
  const modeRef = useRef(mode)
  const timerRef = useRef(new LetterTimer(writingConfig.letterPauseMs.medium))
  const showDocumentRef = useRef<(() => void) | null>(null)
  const onStatusRef = useRef(onStatus)
  useEffect(() => {
    onStatusRef.current = onStatus
  }, [onStatus])

  useEffect(() => {
    const canvas = inkCanvasRef.current
    if (!canvas) return
    const ink = new InkRenderer(canvas)
    const target = () => {
      if (useTutorial.getState().active) return tutorialTarget
      return modeRef.current === 'write' ? writingTarget : drawingTarget
    }
    // Draw mode shows the drawing; Write mode only the letter being written;
    // the tutorial only its practice lines.
    const showDocument = () => ink.setDocument(target().document())
    showDocument()
    const unsubscribeInk = useInk.subscribe(showDocument)
    const unsubscribeWriting = useWriting.subscribe(showDocument)

    let pointed: HTMLElement | null = null
    const controller = new AirController<HTMLElement>({
      settings: () => target().settings(),
      document: () => target().document(),
      commitStroke: (stroke, artboard) => target().commitStroke(stroke, artboard),
      clear: () => target().clear(),
      canClear: () => target().canClear(),
      hitTest: (x, y) => {
        const rect = canvas.getBoundingClientRect()
        return dwellTargetAt(rect.left + x, rect.top + y)
      },
      press: (button) => button.click(),
      highlight: (button) => {
        pointed?.classList.remove(POINTED_CLASS)
        button?.classList.add(POINTED_CLASS)
        pointed = button
      },
      onStatus: (next) => {
        setStatus(next)
        onStatusRef.current?.(next)
      },
    })
    controllerRef.current = controller
    inkRef.current = ink
    showDocumentRef.current = showDocument
    // Starting or ending the tutorial: a line in progress belongs to neither
    // drawing, so it is dropped. Then the other drawing shows.
    const unsubscribeTutorial = useTutorial.subscribe((state, before) => {
      if (state.active !== before.active) controller.cancel()
      showDocument()
    })

    return () => {
      controller.release()
      controllerRef.current = null
      inkRef.current = null
      showDocumentRef.current = null
      pointed?.classList.remove(POINTED_CLASS)
      unsubscribeInk()
      unsubscribeWriting()
      unsubscribeTutorial()
      ink.dispose()
    }
  }, [inkCanvasRef])

  // Switching modes: finish what the pen was doing in the old mode first.
  useEffect(() => {
    if (modeRef.current === mode) return
    controllerRef.current?.release()
    const leftWriting = modeRef.current === 'write'
    modeRef.current = mode
    timerRef.current.reset()
    if (leftWriting) useWriting.getState().discardLetter()
    showDocumentRef.current?.()
  }, [mode])

  // The camera stopped: finish the line in progress.
  useEffect(() => {
    if (!active) controllerRef.current?.release()
  }, [active])

  const onFrame = useCallback<FrameHandler>(
    (hands, frame) => {
      const controller = controllerRef.current
      if (!controller) return null
      const out = controller.update({ hands, ...frame })
      inkRef.current?.setActive(out.activeStroke, out.artboard)
      if (modeRef.current === 'write' && !useTutorial.getState().active) {
        const timer = timerRef.current
        timer.setPauseMs(writingConfig.letterPauseMs[useSettings.getState().letterPause])
        readLetterWhenDone(timer, readerRef.current, out.activeStroke !== null, frame.now)
      }
      return out.pen
    },
    [readerRef],
  )

  return { onFrame, status }
}

/** Reads the letter once the pen has stayed up for a moment. */
function readLetterWhenDone(timer: LetterTimer, reader: LetterReader | null, penDown: boolean, now: number): void {
  const writing = useWriting.getState()
  // Until the reader has loaded, a finished letter waits on screen.
  const lines = reader ? writing.letter.strokes.length : 0
  const state = timer.update(now, penDown, lines)
  const waiting = state.phase === 'waiting'
  if (waiting !== writing.waiting) writing.setWaiting(waiting)
  if (state.phase === 'read' && reader) readLetter(reader)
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
