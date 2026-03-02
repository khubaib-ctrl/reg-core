// ============================================================
// rag-core — Core Type Definitions
// Deep type safety with TypeScript generics
// ============================================================

/**
 * A raw document to be ingested into the RAG pipeline.
 * @template TMeta - Custom metadata shape defined by the user.
 */
export interface Document<TMeta extends Record<string, unknown> = Record<string, unknown>> {
    /** Unique identifier for the document. Auto-generated if not provided. */
    id?: string;
    /** The full text content of the document. */
    content: string;
    /** User-defined metadata attached to the document. */
    metadata?: TMeta;
}

/**
 * A chunk of text produced by splitting a document.
 */
export interface Chunk<TMeta extends Record<string, unknown> = Record<string, unknown>> {
    /** Unique identifier for the chunk. */
    id: string;
    /** The text content of this chunk. */
    content: string;
    /** The source document ID this chunk was derived from. */
    documentId: string;
    /** Position index of this chunk within the source document. */
    index: number;
    /** Inherited metadata from the source document. */
    metadata?: TMeta;
}

/**
 * A chunk with its computed embedding vector.
 */
export interface EmbeddedChunk<TMeta extends Record<string, unknown> = Record<string, unknown>>
    extends Chunk<TMeta> {
    /** The embedding vector representation of the chunk content. */
    embedding: number[];
}

/**
 * A search result returned from the vector store.
 */
export interface SearchResult<TMeta extends Record<string, unknown> = Record<string, unknown>> {
    /** The matched chunk. */
    chunk: Chunk<TMeta>;
    /** Similarity score (0–1, higher is more similar). */
    score: number;
}

/**
 * Options for splitting documents into chunks.
 */
export interface SplitOptions {
    /** Maximum number of characters per chunk. @default 500 */
    chunkSize?: number;
    /** Number of overlapping characters between chunks. @default 50 */
    chunkOverlap?: number;
    /** Custom separators to split on, in priority order. */
    separators?: string[];
}

/**
 * Options for querying the RAG pipeline.
 */
export interface QueryOptions {
    /** Number of top results to return. @default 5 */
    topK?: number;
    /** Whether to re-rank results using the configured ranker. @default false */
    rerank?: boolean;
    /** Whether to run the shield layer on the query. @default true */
    shield?: boolean;
}

/**
 * Shield configuration options.
 */
export interface ShieldConfig {
    /** Enable prompt injection detection. @default true */
    detectInjection?: boolean;
    /** Threat score threshold (0–1) above which a query is blocked. @default 0.7 */
    threshold?: number;
    /** Maximum input length allowed. @default 10000 */
    maxInputLength?: number;
}

/**
 * Result from the injection detector.
 */
export interface ShieldResult {
    /** Whether the input is considered safe. */
    safe: boolean;
    /** Threat score from 0 (safe) to 1 (malicious). */
    score: number;
    /** List of detected threat patterns. */
    threats: string[];
}

/**
 * Top-level configuration for RagCore.
 */
export interface RagCoreConfig<TMeta extends Record<string, unknown> = Record<string, unknown>> {
    /** The embedder to use for generating vectors. */
    embedder: Embedder;
    /** The vector store for persisting and searching embeddings. */
    vectorStore: VectorStore<TMeta>;
    /** Optional ranker for re-ranking search results. */
    ranker?: Ranker;
    /** Shield layer configuration. Pass `false` to disable entirely. */
    shield?: ShieldConfig | false;
}

// ============================================================
// Module Interfaces
// ============================================================

/**
 * Abstract interface for embedding text into vectors.
 */
export interface Embedder {
    /**
     * Generate embeddings for multiple texts.
     * @param texts - Array of text strings to embed.
     * @returns Array of embedding vectors.
     */
    embed(texts: string[]): Promise<number[][]>;

    /**
     * Generate an embedding for a single query text.
     * @param text - The query string to embed.
     * @returns A single embedding vector.
     */
    embedQuery(text: string): Promise<number[]>;
}

/**
 * Abstract interface for vector storage and search.
 */
export interface VectorStore<TMeta extends Record<string, unknown> = Record<string, unknown>> {
    /**
     * Insert or update embedded chunks in the store.
     */
    upsert(chunks: EmbeddedChunk<TMeta>[]): Promise<void>;

    /**
     * Search for similar chunks given a query vector.
     * @param query - The query embedding vector.
     * @param topK - Number of results to return.
     */
    search(query: number[], topK: number): Promise<SearchResult<TMeta>[]>;
}

/**
 * Abstract interface for re-ranking search results.
 */
export interface Ranker {
    /**
     * Re-rank search results based on query relevance.
     * @param query - The original query string.
     * @param results - Initial search results to re-rank.
     */
    rerank<TMeta extends Record<string, unknown> = Record<string, unknown>>(
        query: string,
        results: SearchResult<TMeta>[],
    ): Promise<SearchResult<TMeta>[]>;
}
