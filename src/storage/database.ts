// DrawAir's saved work, in this browser's IndexedDB: the gallery of drawings,
// and the drawing and text open in the workspace, so a reload loses nothing.
// Nothing is ever uploaded.

import { type DBSchema, type IDBPDatabase, openDB } from 'idb'
import type { InkDocument } from '../drawing/document.ts'
import type { PlainBackground } from '../state/settingsStore.ts'
import { packDocument, type StoredDocument, unpackDocument } from './packing.ts'

/** A drawing in the gallery. */
export interface Artwork {
  id: string
  /** When it was first saved, in milliseconds since 1970. */
  createdAt: number
  /** When it was last saved. */
  updatedAt: number
  doc: InkDocument
  /** What was behind it while it was drawn, so its preview looks the same. */
  background: PlainBackground
}

/** The drawing open in the workspace. */
export interface Draft {
  doc: InkDocument
  /** The gallery artwork it was saved as or opened from, or null. */
  artworkId: string | null
  /** True if it has changed since it was last saved to the gallery. */
  unsaved: boolean
}

interface ArtworkRecord extends Omit<Artwork, 'doc'> {
  doc: StoredDocument
}

interface DraftRecord extends Omit<Draft, 'doc'> {
  kind: 'draft'
  doc: StoredDocument
}

interface TextRecord {
  kind: 'text'
  text: string
}

interface DrawAirSchema extends DBSchema {
  artworks: { key: string; value: ArtworkRecord; indexes: { byUpdated: number } }
  /** The workspace's drawing and text, under the keys 'draft' and 'text'. */
  session: { key: string; value: DraftRecord | TextRecord }
}

const DB_NAME = 'drawair'
const DB_VERSION = 1

let connection: Promise<IDBPDatabase<DrawAirSchema>> | null = null

function database(): Promise<IDBPDatabase<DrawAirSchema>> {
  if (!connection) {
    if (typeof indexedDB === 'undefined') return Promise.reject(new Error('This browser has no IndexedDB.'))
    const opening = openDB<DrawAirSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore('artworks', { keyPath: 'id' }).createIndex('byUpdated', 'updatedAt')
        db.createObjectStore('session')
      },
      // A newer DrawAir in another tab needs to upgrade the database: let it.
      blocking() {
        void opening.then((db) => db.close())
        connection = null
      },
    })
    opening.catch(() => {
      connection = null
    })
    connection = opening
  }
  return connection
}

/** Closes the connection; the next call opens a new one. For tests. */
export async function closeDatabase(): Promise<void> {
  const open = connection
  connection = null
  if (open) (await open.catch(() => null))?.close()
}

/** Every drawing in the gallery, newest first. Records that cannot be read are left out. */
export async function listArtworks(): Promise<Artwork[]> {
  const records = await (await database()).getAllFromIndex('artworks', 'byUpdated')
  const artworks: Artwork[] = []
  for (const record of records.reverse()) {
    const artwork = artworkOf(record)
    if (artwork) artworks.push(artwork)
  }
  return artworks
}

export async function getArtwork(id: string): Promise<Artwork | null> {
  const record = await (await database()).get('artworks', id)
  return record ? artworkOf(record) : null
}

/** Adds the artwork, or replaces the one with the same id. */
export async function putArtwork(artwork: Artwork): Promise<void> {
  await (await database()).put('artworks', { ...artwork, doc: packDocument(artwork.doc) })
}

export async function deleteArtwork(id: string): Promise<void> {
  await (await database()).delete('artworks', id)
}

export async function readDraft(): Promise<Draft | null> {
  const record = await (await database()).get('session', 'draft')
  if (record?.kind !== 'draft') return null
  const doc = unpackDocument(record.doc)
  if (!doc) return null
  return {
    doc,
    artworkId: typeof record.artworkId === 'string' ? record.artworkId : null,
    unsaved: record.unsaved === true,
  }
}

export async function writeDraft(draft: Draft): Promise<void> {
  const record: DraftRecord = { kind: 'draft', ...draft, doc: packDocument(draft.doc) }
  await (await database()).put('session', record, 'draft')
}

export async function readText(): Promise<string | null> {
  const record = await (await database()).get('session', 'text')
  return record?.kind === 'text' && typeof record.text === 'string' ? record.text : null
}

export async function writeText(text: string): Promise<void> {
  await (await database()).put('session', { kind: 'text', text }, 'text')
}

function artworkOf(record: ArtworkRecord): Artwork | null {
  const doc = unpackDocument(record.doc)
  if (!doc?.artboard || typeof record.id !== 'string') return null
  return {
    id: record.id,
    createdAt: Number(record.createdAt) || 0,
    updatedAt: Number(record.updatedAt) || 0,
    doc,
    background: record.background === 'white' ? 'white' : 'dark',
  }
}
