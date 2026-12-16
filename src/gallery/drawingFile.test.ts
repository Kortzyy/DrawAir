// Sets up IndexedDB, as browsers have it, for Node.
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Stroke } from '../drawing/document.ts'
import { useInk } from '../drawing/inkStore.ts'
import { useSettings } from '../state/settingsStore.ts'
import { closeDatabase, getArtwork, listArtworks } from '../storage/database.ts'
import { saveDrawing } from './drawingFile.ts'

const ARTBOARD = { width: 1280, height: 720 }
const line = (x: number): Stroke => ({
  tool: 'brush',
  color: '#22D3EE',
  width: 8,
  points: [
    { x, y: 10 },
    { x: x + 50, y: 60 },
  ],
})

describe('saving the workspace drawing to the gallery', () => {
  beforeEach(async () => {
    await closeDatabase()
    globalThis.indexedDB = new IDBFactory()
    useInk.setState(useInk.getInitialState(), true)
    useSettings.setState({ cameraPicture: true, plainBackground: 'white' })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not save a blank drawing', async () => {
    expect(await saveDrawing()).toBe('blank')
    expect(await listArtworks()).toEqual([])
  })

  it('saves a new drawing, then updates the same artwork', async () => {
    vi.useFakeTimers({ now: 1_000, toFake: ['Date'] })
    useInk.getState().commitStroke(line(0), ARTBOARD)
    expect(await saveDrawing()).toBe('created')
    const id = useInk.getState().artworkId
    expect(id).not.toBeNull()

    expect(await saveDrawing()).toBe('unchanged')

    vi.setSystemTime(5_000)
    useInk.getState().commitStroke(line(100), ARTBOARD)
    expect(await saveDrawing()).toBe('updated')
    const saved = await getArtwork(id ?? '')
    expect(saved?.doc.strokes).toHaveLength(2)
    expect(saved?.createdAt).toBe(1_000)
    expect(saved?.updatedAt).toBe(5_000)
    expect(await listArtworks()).toHaveLength(1)
  })

  it('remembers what was behind the drawing', async () => {
    useSettings.setState({ cameraPicture: false, plainBackground: 'white' })
    useInk.getState().commitStroke(line(0), ARTBOARD)
    await saveDrawing()
    expect((await listArtworks())[0].background).toBe('white')

    // Over the camera picture, the preview uses the dark background.
    useSettings.setState({ cameraPicture: true })
    useInk.getState().commitStroke(line(100), ARTBOARD)
    await saveDrawing()
    expect((await listArtworks())[0].background).toBe('dark')
  })

  it('runs one save at a time', async () => {
    useInk.getState().commitStroke(line(0), ARTBOARD)
    const [first, second] = await Promise.all([saveDrawing(), saveDrawing()])
    expect([first, second]).toEqual(['created', 'created'])
    expect(await listArtworks()).toHaveLength(1)
  })
})
