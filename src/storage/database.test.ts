// Sets up IndexedDB, as browsers have it, for Node.
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { EMPTY_DOCUMENT, type InkDocument } from '../drawing/document.ts'
import {
  type Artwork,
  closeDatabase,
  deleteArtwork,
  getArtwork,
  listArtworks,
  putArtwork,
  readDraft,
  readText,
  writeDraft,
  writeText,
} from './database.ts'

const drawing = (x: number): InkDocument => ({
  artboard: { width: 1280, height: 720 },
  strokes: [
    {
      tool: 'brush',
      color: '#22D3EE',
      width: 8,
      points: [
        { x, y: 10 },
        { x: x + 50, y: 60 },
      ],
    },
  ],
})

const artwork = (id: string, updatedAt: number): Artwork => ({
  id,
  createdAt: 1000,
  updatedAt,
  doc: drawing(updatedAt),
  background: 'dark',
})

describe('the gallery in IndexedDB', () => {
  beforeEach(async () => {
    // A fresh, empty browser database for each test.
    await closeDatabase()
    globalThis.indexedDB = new IDBFactory()
  })

  it('lists drawings newest first', async () => {
    await putArtwork(artwork('a', 2000))
    await putArtwork(artwork('b', 3000))
    await putArtwork(artwork('c', 1500))
    expect((await listArtworks()).map((a) => a.id)).toEqual(['b', 'a', 'c'])
  })

  it('reads back the drawing that was saved', async () => {
    await putArtwork({ ...artwork('a', 2000), background: 'white' })
    expect(await getArtwork('a')).toEqual({ ...artwork('a', 2000), background: 'white' })
    expect(await getArtwork('missing')).toBeNull()
  })

  it('replaces a drawing saved again under the same id', async () => {
    await putArtwork(artwork('a', 2000))
    await putArtwork({ ...artwork('a', 4000), doc: drawing(99) })
    const all = await listArtworks()
    expect(all).toHaveLength(1)
    expect(all[0].doc).toEqual(drawing(99))
  })

  it('deletes a drawing', async () => {
    await putArtwork(artwork('a', 2000))
    await putArtwork(artwork('b', 3000))
    await deleteArtwork('a')
    expect((await listArtworks()).map((a) => a.id)).toEqual(['b'])
  })

  it('leaves out a record that is not a drawing it can show', async () => {
    await putArtwork(artwork('a', 2000))
    await putArtwork({ ...artwork('empty', 3000), doc: EMPTY_DOCUMENT })
    expect((await listArtworks()).map((a) => a.id)).toEqual(['a'])
  })

  it('keeps the workspace drawing and its link to the gallery', async () => {
    expect(await readDraft()).toBeNull()
    await writeDraft({ doc: drawing(5), artworkId: 'a', unsaved: true })
    expect(await readDraft()).toEqual({ doc: drawing(5), artworkId: 'a', unsaved: true })
    await writeDraft({ doc: EMPTY_DOCUMENT, artworkId: null, unsaved: false })
    expect(await readDraft()).toEqual({ doc: EMPTY_DOCUMENT, artworkId: null, unsaved: false })
  })

  it('keeps the typed text', async () => {
    expect(await readText()).toBeNull()
    await writeText('HELLO 2026')
    expect(await readText()).toBe('HELLO 2026')
  })
})
