import { Brush, Eraser, Redo2, Trash2, Undo2 } from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react'
import { inkConfig } from '../../config/drawair.config.ts'
import { useInk } from '../../drawing/inkStore.ts'
import { DWELL_ATTRIBUTE } from '../../interaction/dwellAttribute.ts'
import { type BrushSize, useSettings } from '../../state/settingsStore.ts'

export type Flyout = 'color' | 'size' | 'export' | null

/** Every control here can also be pressed by holding two fingers on it. */
const pressable = { [DWELL_ATTRIBUTE]: '' }

/** On-screen dot sizes for the line size buttons, in pixels. */
const DOT_PX: Record<BrushSize, number> = { S: 6, M: 11, L: 18 }

interface Props {
  flyout: Flyout
  onFlyout: (flyout: Flyout) => void
  /** The side of the screen the drawing hand is on, so the tools are in easy reach. */
  side: 'left' | 'right'
}

export function Toolbar({ flyout, onFlyout, side }: Props) {
  const tool = useInk((s) => s.tool)
  const setTool = useInk((s) => s.setTool)
  const canUndo = useInk((s) => s.history.past.length > 0)
  const canRedo = useInk((s) => s.history.future.length > 0)
  const empty = useInk((s) => s.history.present.strokes.length === 0)
  const undo = useInk((s) => s.undo)
  const redo = useInk((s) => s.redo)
  const clear = useInk((s) => s.clear)
  const inkColor = useSettings((s) => s.inkColor)
  const setInkColor = useSettings((s) => s.setInkColor)
  const brushSize = useSettings((s) => s.brushSize)
  const setBrushSize = useSettings((s) => s.setBrushSize)
  const color = inkConfig.colors.find((c) => c.value === inkColor) ?? inkConfig.colors[0]
  const size = inkConfig.sizes.find((s) => s.id === brushSize) ?? inkConfig.sizes[1]
  const toolbarRef = useRef<HTMLDivElement>(null)

  // A click anywhere else closes an open color or size list.
  useEffect(() => {
    if (flyout !== 'color' && flyout !== 'size') return
    const onPointerDown = (event: PointerEvent) => {
      if (!toolbarRef.current?.contains(event.target as Node)) onFlyout(null)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [flyout, onFlyout])

  return (
    <div ref={toolbarRef} className={`toolbar toolbar--${side} glass`} role="group" aria-label="Drawing tools">
      <ToolButton label="Brush" shortcut="B" pressed={tool === 'brush'} onClick={() => setTool('brush')}>
        <Brush size={22} aria-hidden="true" />
      </ToolButton>
      <ToolButton label="Eraser" shortcut="E" pressed={tool === 'eraser'} onClick={() => setTool('eraser')}>
        <Eraser size={22} aria-hidden="true" />
      </ToolButton>

      <span className="toolbar__divider" aria-hidden="true" />

      <div className="toolbar__slot">
        <ToolButton
          label={`Color: ${color.name}`}
          expanded={flyout === 'color'}
          onClick={() => onFlyout(flyout === 'color' ? null : 'color')}
        >
          <span className="swatch-dot" style={{ '--swatch': color.value } as CSSProperties} aria-hidden="true" />
        </ToolButton>
        {flyout === 'color' && (
          <div className="flyout flyout--colors glass" role="group" aria-label="Ink color">
            {inkConfig.colors.map((c) => (
              <button
                key={c.value}
                type="button"
                className="swatch"
                {...pressable}
                aria-pressed={c.value === inkColor}
                aria-label={c.name}
                title={c.name}
                style={{ '--swatch': c.value } as CSSProperties}
                onClick={() => {
                  setInkColor(c.value)
                  setTool('brush')
                  onFlyout(null)
                }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="toolbar__slot">
        <ToolButton
          label={`Size: ${size.name}`}
          expanded={flyout === 'size'}
          onClick={() => onFlyout(flyout === 'size' ? null : 'size')}
        >
          <SizeDot size={size.id} />
        </ToolButton>
        {flyout === 'size' && (
          <div className="flyout flyout--sizes glass" role="group" aria-label="Line size">
            {inkConfig.sizes.map((s) => (
              <button
                key={s.id}
                type="button"
                className="size-option"
                {...pressable}
                aria-pressed={s.id === brushSize}
                onClick={() => {
                  setBrushSize(s.id)
                  onFlyout(null)
                }}
              >
                <SizeDot size={s.id} />
                <span>{s.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <span className="toolbar__divider" aria-hidden="true" />

      <ToolButton label="Undo" shortcut="Ctrl+Z" keys="Control+Z Meta+Z" disabled={!canUndo} onClick={undo}>
        <Undo2 size={22} aria-hidden="true" />
      </ToolButton>
      <ToolButton
        label="Redo"
        shortcut="Ctrl+Shift+Z"
        keys="Control+Shift+Z Control+Y Meta+Shift+Z"
        disabled={!canRedo}
        onClick={redo}
      >
        <Redo2 size={22} aria-hidden="true" />
      </ToolButton>
      <ToolButton label="Clear canvas" danger disabled={empty} onClick={() => clear()}>
        <Trash2 size={22} aria-hidden="true" />
      </ToolButton>
    </div>
  )
}

function SizeDot({ size }: { size: BrushSize }) {
  return <span className="size-dot" style={{ '--dot': `${DOT_PX[size]}px` } as CSSProperties} aria-hidden="true" />
}

export interface ToolButtonProps {
  /** The button's name for assistive technology, and its tooltip unless `tip` is given. */
  label: string
  /** The tooltip, when the button already shows part of its name, as ABC does. */
  tip?: string
  /** Shown next to the tooltip, e.g. "Ctrl+Z". */
  shortcut?: string
  /** For assistive technology, in aria-keyshortcuts form. Defaults to `shortcut`. */
  keys?: string
  pressed?: boolean
  /** Set for buttons that open a list. */
  expanded?: boolean
  disabled?: boolean
  danger?: boolean
  onClick: () => void
  children: ReactNode
}

/** A square button with an icon and a tooltip; also pressed by pointing at it. */
export function ToolButton({
  label,
  tip,
  shortcut,
  keys,
  pressed,
  expanded,
  disabled,
  danger,
  onClick,
  children,
}: ToolButtonProps) {
  return (
    <button
      type="button"
      className={`tool${danger ? ' tool--danger' : ''}`}
      {...pressable}
      aria-label={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-haspopup={expanded === undefined ? undefined : 'true'}
      aria-keyshortcuts={keys ?? shortcut}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      <span className="tool__tip" aria-hidden="true">
        {tip ?? label}
        {shortcut && <kbd>{shortcut}</kbd>}
      </span>
    </button>
  )
}
