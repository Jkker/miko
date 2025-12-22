import { createCollection } from '@tanstack/react-db'
import { rxdbCollectionOptions } from '@tanstack/rxdb-db-collection'
import {
  addRxPlugin,
  createRxDatabase,
  ExtractDocumentTypeFromTypedRxJsonSchema,
  toTypedRxJsonSchema,
  type RxCollection,
} from 'rxdb'
import { RxDBDevModePlugin } from 'rxdb/plugins/dev-mode'
import { RxDBMigrationSchemaPlugin } from 'rxdb/plugins/migration-schema'
import { getRxStorageDexie } from 'rxdb/plugins/storage-dexie'

import { wrappedValidateAjvStorage } from 'rxdb/plugins/validate-ajv'

// Add helper plugins
if (import.meta.env.DEV) {
  addRxPlugin(RxDBDevModePlugin)
}
addRxPlugin(RxDBMigrationSchemaPlugin)

const schema = toTypedRxJsonSchema({
  version: 1,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    url: { type: 'string' },
    title: { type: 'string' },
    html: { type: 'string' },
    markdown: { type: 'string' },
    excerpt: { type: 'string' },
    fetchedAt: { type: 'number' },
    createdAt: { type: 'number' },
    status: {
      type: 'string',
      enum: ['pending', 'saved', 'failed'],
      default: 'pending',
    },
    tags: {
      type: 'array',
      items: {
        type: 'string',
      },
    },
    category: {
      type: 'string',
      enum: ['website', 'text', 'video', 'unknown'],
      default: 'unknown',
    },
    // Source is optional to support backward compatibility with existing items
    // and for items created from plain text (not fetched from a URL)
    source: {
      type: 'object',
      properties: {
        providerId: { type: 'string' },
        providerName: { type: 'string' },
      },
      required: ['providerId', 'providerName'],
    },
    // Subtitles for video content (optional)
    subtitles: {
      type: 'object',
      properties: {
        plaintext: { type: 'string' }, // Plain text version of subtitles
        timestamped: { type: 'string' }, // Timestamped version (e.g., SRT/VTT format)
      },
    },
    // AI-generated summary (optional)
    summary: {
      type: 'object',
      properties: {
        text: { type: 'string' }, // The generated summary text
        generatedAt: { type: 'number' }, // Timestamp of when summary was generated
        provider: { type: 'string' }, // Provider used (e.g., 'openai', 'chrome-summarizer', 'anthropic')
      },
      required: ['text', 'generatedAt', 'provider'],
    },
  },
  required: ['id', 'url', 'title', 'html', 'markdown', 'excerpt', 'createdAt'],
} as const)

export type Item = ExtractDocumentTypeFromTypedRxJsonSchema<typeof schema>

export const db = await createRxDatabase<{ items: RxCollection<Item> }>({
  name: 'miko',
  storage: wrappedValidateAjvStorage({ storage: getRxStorageDexie() }),
})
await db.addCollections({
  items: {
    schema,
    migrationStrategies: {
      // Migration from version 0 to version 1: adds summary field
      1: (oldDoc) => {
        // Existing documents don't have a summary yet - that's okay, it's optional
        // No transformation needed, just return the old document as-is
        return oldDoc
      },
    },
  },
})

export const collection = createCollection(rxdbCollectionOptions({ rxCollection: db.items }))

export const commands = {
  saveItem: db.items.upsert.bind(db.items),
  deleteItem: async (id: string) => {
    const doc = await db.items.findOne(id).exec()
    if (doc) {
      await doc.remove()
    }
  },
  updateItemTags: async (id: string, tags: string[]) => {
    const doc = await db.items.findOne(id).exec()
    if (doc) {
      await doc.patch({ tags })
    }
  },
  updateItemSummary: async (
    id: string,
    summary: { text: string; generatedAt: number; provider: string },
  ) => {
    const doc = await db.items.findOne(id).exec()
    if (doc) {
      await doc.patch({ summary })
    }
  },
}

export const queries = {
  getItemById: async (id: string) => {
    const doc = await db.items.findOne(id).exec()
    return doc ? doc.toJSON() : null
  },
  getAllIds: async () => {
    const allDocs = await db.items.find().exec()
    const ids = new Set(allDocs.map((d) => d.id))
    return ids
  },
  getAllTags: async () => {
    const allDocs = await db.items.find().exec()
    const tagSet = new Set<string>()
    for (const doc of allDocs) {
      const tags = doc.tags
      if (tags) {
        for (const tag of tags) {
          tagSet.add(tag)
        }
      }
    }
    return Array.from(tagSet).toSorted()
  },
}
