/**
 * Shared type definitions for the miko application
 * Single source of truth for common interfaces
 */

/**
 * Parameters for ingesting content
 */
export interface IngestParams {
  url?: string
  text?: string
  title?: string
}

/**
 * Result of ingest operation
 */
export interface IngestResult {
  id: string
  title: string
  url: string
  html: string
  markdown: string
  message?: string
  /** Metadata about how the content was fetched */
  source?: {
    providerId: string
    providerName: string
  }
}
