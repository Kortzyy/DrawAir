import { Check, Download, FilePlus2, Save } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { isBlank } from '../../drawing/document.ts'
import { hasUnsavedChanges, useInk } from '../../drawing/inkStore.ts'
import { exportDrawing, saveDrawingAndTell } from '../../gallery/drawingFile.ts'
import { EXPORT_BACKGROUNDS } from '../../gallery/exportBackgrounds.ts'
import type { Replacement } from '../../gallery/useUnsavedGuard.tsx'
import { DWELL_ATTRIBUTE } from '../../interaction/dwellAttribute.ts'
import { useSettings } from '../../state/settingsStore.ts'
import { useStorageStatus } from '../../storage/autosave.ts'
import { showToast } from '../../ui/toastStore.ts'
import type { Flyout } from './Toolbar.tsx'

/** Everything here can also be pressed by pointing at it with two fingers. */
const pressable = { [DWELL_ATTRIBUTE]: '' }

interface Props {
  flyout: Flyout
  onFlyout: (flyout: Flyout) => void
  /** Asks before the drawing is replaced while it has unsaved changes. */
  guard: (replacement: Replacement, proceed: () => void) => void
}

/** Save, New and Export for the drawing, in the top bar in Draw mode. */
export function FileActions({ flyout, onFlyout, guard }: Props) {
  const blank = useInk((s) => isBlank(s.history.present))
  const unsaved = useInk(hasUnsavedChanges)
  const inGallery = useInk((s) => s.artworkId !== null)
  const storage = useStorageStatus((s) => s.status)
  const exportBackground = useSettings((s) => s.exportBackground)
  const menuRef = useRef<HTMLDivElement>(null)
  const exportOpen = flyout === 'export'
  const saved = !unsaved && inGallery && !blank

  // A click anywhere else closes the export list.
  useEffect(() => {
    if (!exportOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onFlyout(null)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [exportOpen, onFlyout])

  let saveTitle = 'Save to your gallery in this browser (Ctrl+S)'
  if (storage === 'unavailable') saveTitle = 'This browser does not allow saving'
  else if (blank) saveTitle = 'Draw something to save it'
  else if (saved) saveTitle = 'Saved in your gallery'

  return (
    <div className="file-actions" role="group" aria-label="Drawing">
      <button
        type="button"
        className={`btn glass file-actions__save${unsaved ? ' btn--primary' : ' btn--ghost'}`}
        {...pressable}
        disabled={!unsaved || storage !== 'ready'}
        aria-keyshortcuts="Control+S Meta+S"
        title={saveTitle}
        onClick={() => void saveDrawingAndTell()}
      >
        {saved ? <Check size={20} aria-hidden="true" /> : <Save size={20} aria-hidden="true" />}
        <span className="btn__label btn__label--keep">{saved ? 'Saved' : 'Save'}</span>
      </button>
      {/* On laptop screens New and Export show only their icons, and their
          names appear as tooltips. A disabled button says why in its title. */}
      <button
        type="button"
        className="btn btn--ghost glass"
        {...pressable}
        disabled={blank && !inGallery}
        title={blank && !inGallery ? 'This is already a new drawing' : undefined}
        onClick={() =>
          guard('new', () => {
            useInk.getState().startNew()
            showToast(inGallery ? 'New drawing started. The last one is in your gallery.' : 'New drawing started.')
          })
        }
      >
        <FilePlus2 size={20} aria-hidden="true" />
        <span className="btn__label">New</span>
      </button>
      <div ref={menuRef} className="menu-slot">
        <button
          type="button"
          className="btn btn--ghost glass toggle"
          {...pressable}
          disabled={blank}
          aria-expanded={exportOpen}
          aria-haspopup="true"
          title={blank ? 'Draw something to export it' : undefined}
          onClick={() => onFlyout(exportOpen ? null : 'export')}
        >
          <Download size={20} aria-hidden="true" />
          <span className="btn__label">Export</span>
        </button>
        {exportOpen && (
          <div className="menu glass" role="group" aria-label="Download a PNG with this background">
            <p className="menu__title">Download PNG</p>
            {EXPORT_BACKGROUNDS.map((background) => (
              <button
                key={background.id}
                type="button"
                className="menu__item"
                {...pressable}
                aria-describedby={`export-${background.id}-hint`}
                onClick={() => {
                  onFlyout(null)
                  void exportDrawing(useInk.getState().history.present, background.id)
                }}
              >
                <span className={`bg-swatch bg-swatch--${background.id}`} aria-hidden="true" />
                <span className="menu__text">
                  <span>
                    {background.name}
                    {background.id === exportBackground && <span className="menu__badge">Default</span>}
                  </span>
                  <span id={`export-${background.id}-hint`} className="menu__hint">
                    {background.hint}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
