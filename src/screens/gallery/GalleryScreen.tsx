import {
  ArrowLeft,
  CircleExclamationPoint,
  Download,
  FolderOpen,
  HardDrive,
  Images,
  LoaderCircle,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { routeHref } from '../../app/routes.ts'
import { exportSize, paintDrawing } from '../../drawing/exportImage.ts'
import { hasUnsavedChanges, useInk } from '../../drawing/inkStore.ts'
import { exportDrawing, saveDrawingAndTell } from '../../gallery/drawingFile.ts'
import { EXPORT_BACKGROUNDS } from '../../gallery/exportBackgrounds.ts'
import { useUnsavedGuard } from '../../gallery/useUnsavedGuard.tsx'
import { type ExportBackground, useSettings } from '../../state/settingsStore.ts'
import { useStorageStatus } from '../../storage/autosave.ts'
import { type Artwork, deleteArtwork, getArtwork, listArtworks, putArtwork } from '../../storage/database.ts'
import { ChoiceField } from '../../ui/fields.tsx'
import { ToastHost } from '../../ui/ToastHost.tsx'
import { showToast } from '../../ui/toastStore.ts'
import './Gallery.css'

/** Previews are drawn with their longer side this many pixels long: sharp on high-density screens. */
const PREVIEW_LONG_SIDE = 720

const DRAW_HREF = routeHref('workspace', { mode: 'draw' })

type GalleryState =
  | { phase: 'loading' }
  | { phase: 'ready'; artworks: Artwork[] }
  | { phase: 'unavailable'; message: string }

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const backgroundChoices = EXPORT_BACKGROUNDS.map(({ id, name }) => ({ value: id, label: name }))

/** The drawings saved in this browser: preview, open, download and delete. */
export default function GalleryScreen() {
  const [state, setState] = useState<GalleryState>({ phase: 'loading' })
  const headingRef = useRef<HTMLHeadingElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const exportBackground = useSettings((s) => s.exportBackground)
  const setExportBackground = useSettings((s) => s.setExportBackground)
  const linkedId = useInk((s) => s.artworkId)
  const workspaceUnsaved = useInk(hasUnsavedChanges)
  const storage = useStorageStatus((s) => s.status)
  const { guard, dialog } = useUnsavedGuard()

  useEffect(() => {
    document.title = 'Gallery · DrawAir'
    headingRef.current?.focus()
  }, [])

  const reload = useCallback(() => {
    return listArtworks().then(
      (artworks) => setState({ phase: 'ready', artworks }),
      (error: unknown) => {
        console.warn('DrawAir: the gallery could not be read.', error)
        setState({ phase: 'unavailable', message: error instanceof Error ? error.message : String(error) })
      },
    )
  }, [])

  useEffect(() => {
    let current = true
    listArtworks().then(
      (artworks) => current && setState({ phase: 'ready', artworks }),
      (error: unknown) => {
        if (!current) return
        console.warn('DrawAir: the gallery could not be read.', error)
        setState({ phase: 'unavailable', message: error instanceof Error ? error.message : String(error) })
      },
    )
    return () => {
      current = false
    }
  }, [])

  const goToWorkspace = () => {
    useSettings.getState().setMode('draw')
    window.location.hash = DRAW_HREF
  }

  const startNew = () =>
    guard('new', () => {
      useInk.getState().startNew()
      goToWorkspace()
    })

  const open = (artwork: Artwork) =>
    guard('open', () => {
      // Read it again: saving first may just have changed it.
      getArtwork(artwork.id).then(
        (latest) => {
          if (!latest) {
            showToast('That drawing is no longer in your gallery.', { tone: 'error' })
            void reload()
            return
          }
          useInk.getState().open(latest.id, latest.doc)
          goToWorkspace()
        },
        (error: unknown) => {
          console.warn('DrawAir: the drawing could not be opened.', error)
          showToast('That drawing could not be opened.', { tone: 'error' })
        },
      )
    })

  const saveWorkspaceDrawing = async () => {
    if (await saveDrawingAndTell()) await reload()
  }

  const remove = async (artwork: Artwork, index: number) => {
    const ink = useInk.getState()
    const linked = ink.artworkId === artwork.id
    const savedBefore = ink.saved
    try {
      await deleteArtwork(artwork.id)
    } catch (error) {
      console.warn('DrawAir: the drawing could not be deleted.', error)
      showToast('That drawing could not be deleted.', { tone: 'error' })
      return
    }
    // The drawing stays in the workspace, now as one that is not in the gallery.
    if (linked) useInk.getState().unlink()
    setState((s) => (s.phase === 'ready' ? { ...s, artworks: s.artworks.filter((a) => a.id !== artwork.id) } : s))
    // Keep the keyboard in the list: on the next drawing, or the one before.
    requestAnimationFrame(() => {
      const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('.artwork__open')
      const next = buttons?.[Math.min(index, buttons.length - 1)]
      if (next) next.focus()
      else headingRef.current?.focus()
    })
    showToast('Drawing deleted.', {
      action: {
        label: 'Undo',
        icon: 'undo',
        run: () => {
          void putArtwork(artwork).then(
            () => {
              if (linked && useInk.getState().artworkId === null) useInk.getState().markSaved(artwork.id, savedBefore)
              return reload()
            },
            (error: unknown) => {
              console.warn('DrawAir: the drawing could not be put back.', error)
              showToast('The drawing could not be put back.', { tone: 'error' })
            },
          )
        },
      },
    })
  }

  const artworks = state.phase === 'ready' ? state.artworks : []

  return (
    <div className="gallery">
      <header className="gallery__header">
        <a className="btn btn--ghost" href={routeHref('home')}>
          <ArrowLeft size={20} aria-hidden="true" />
          <span className="gallery__back-label">Home</span>
        </a>
        <h1 ref={headingRef} tabIndex={-1} className="gallery__title">
          <Images size={28} aria-hidden="true" />
          Gallery
        </h1>
        <button type="button" className="btn btn--primary" onClick={startNew}>
          <Plus size={20} aria-hidden="true" />
          New drawing
        </button>
      </header>

      <main className="gallery__main">
        <div className="gallery__bar">
          <p className="gallery__note">
            <HardDrive size={18} aria-hidden="true" />
            Kept in this browser only. Nothing is uploaded, and clearing this site’s data deletes them.
          </p>
          {state.phase === 'ready' && artworks.length > 0 && (
            <div className="gallery__export">
              <ChoiceField<ExportBackground>
                label="PNG background"
                value={exportBackground}
                options={backgroundChoices}
                onChange={setExportBackground}
              />
            </div>
          )}
        </div>

        {workspaceUnsaved && storage === 'ready' && (
          <section className="gallery__callout" aria-labelledby="unsaved-title">
            <Pencil size={22} aria-hidden="true" className="gallery__callout-icon" />
            <div>
              <h2 id="unsaved-title">
                {linkedId ? 'Your drawing in the workspace has unsaved changes' : 'Your drawing in the workspace is not saved'}
              </h2>
              <p>
                {linkedId
                  ? 'They are kept as you left them, but the gallery still has the version you saved before.'
                  : 'It is kept as you left it, but it is not in your gallery yet.'}
              </p>
            </div>
            <div className="gallery__callout-actions">
              <button type="button" className="btn btn--primary btn--sm" onClick={() => void saveWorkspaceDrawing()}>
                <Save size={18} aria-hidden="true" />
                {linkedId ? 'Save changes' : 'Save to gallery'}
              </button>
              <a className="btn btn--ghost btn--sm" href={DRAW_HREF}>
                Back to it
              </a>
            </div>
          </section>
        )}

        {state.phase === 'loading' && (
          <p className="gallery__loading" role="status">
            <LoaderCircle size={22} className="spin" aria-hidden="true" />
            Opening your gallery…
          </p>
        )}

        {state.phase === 'unavailable' && (
          <section className="gallery__empty" role="alert">
            <CircleExclamationPoint size={40} aria-hidden="true" className="gallery__empty-icon" />
            <h2>Your gallery is not available</h2>
            <p>
              This browser does not let DrawAir keep drawings, for example in a private window. You can still draw and
              download your drawings as PNG pictures.
            </p>
            <p className="gallery__detail">{state.message}</p>
          </section>
        )}

        {state.phase === 'ready' && artworks.length === 0 && (
          <section className="gallery__empty" aria-labelledby="empty-title">
            <Images size={40} aria-hidden="true" className="gallery__empty-icon" />
            <h2 id="empty-title">No drawings yet</h2>
            <p>Draw something in the workspace and press Save. Your drawings appear here, newest first.</p>
            <a className="btn btn--primary" href={DRAW_HREF}>
              <Pencil size={20} aria-hidden="true" />
              Start drawing
            </a>
          </section>
        )}

        {artworks.length > 0 && (
          <>
            <h2 className="sr-only">
              {artworks.length === 1 ? '1 drawing' : `${artworks.length} drawings`}, newest first
            </h2>
            <ul ref={listRef} className="gallery__grid" role="list">
              {artworks.map((artwork, index) => (
                <ArtworkCard
                  key={artwork.id}
                  artwork={artwork}
                  inWorkspace={artwork.id === linkedId}
                  changedInWorkspace={artwork.id === linkedId && workspaceUnsaved}
                  onOpen={() => open(artwork)}
                  onDownload={() => void exportDrawing(artwork.doc, exportBackground)}
                  onDelete={() => void remove(artwork, index)}
                />
              ))}
            </ul>
          </>
        )}
      </main>

      <ToastHost placement="bottom" />
      {dialog}
    </div>
  )
}

interface CardProps {
  artwork: Artwork
  inWorkspace: boolean
  changedInWorkspace: boolean
  onOpen: () => void
  onDownload: () => void
  onDelete: () => void
}

function ArtworkCard({ artwork, inWorkspace, changedInWorkspace, onOpen, onDownload, onDelete }: CardProps) {
  const date = dateFormat.format(artwork.updatedAt)
  const lines = artwork.doc.strokes.filter((s) => s.tool === 'brush').length
  const titleId = `artwork-${artwork.id}`
  return (
    <li className="artwork" aria-labelledby={titleId}>
      <div className={`artwork__frame artwork__frame--${artwork.background}`}>
        <ArtworkPreview artwork={artwork} label={`Preview of the drawing saved ${date}`} />
      </div>
      <div className="artwork__body">
        <h3 id={titleId} className="artwork__title">
          {date}
        </h3>
        <p className="artwork__meta">
          {lines === 1 ? '1 line' : `${lines} lines`}
          {inWorkspace && (
            <span className="artwork__badge">{changedInWorkspace ? 'Open, with unsaved changes' : 'Open now'}</span>
          )}
        </p>
      </div>
      <div className="artwork__actions">
        <button type="button" className="btn btn--primary btn--sm artwork__open" onClick={onOpen}>
          <FolderOpen size={18} aria-hidden="true" />
          Open
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onDownload} title="Download as a PNG picture">
          <Download size={18} aria-hidden="true" />
          PNG
        </button>
        <button
          type="button"
          className="icon-btn artwork__delete"
          aria-label={`Delete the drawing saved ${date}`}
          title="Delete"
          onClick={onDelete}
        >
          <Trash2 size={20} aria-hidden="true" />
        </button>
      </div>
    </li>
  )
}

/** The drawing, redrawn from its lines over the background it was drawn on. */
function ArtworkPreview({ artwork, label }: { artwork: Artwork; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const artboard = artwork.doc.artboard
    if (!canvas || !artboard) return
    const size = exportSize(artboard, PREVIEW_LONG_SIDE)
    canvas.width = size.width
    canvas.height = size.height
    const ctx = canvas.getContext('2d')
    if (ctx) paintDrawing(ctx, artwork.doc, size, artwork.background)
  }, [artwork])
  return <canvas ref={ref} className="artwork__preview" role="img" aria-label={label} />
}
