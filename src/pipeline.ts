import type { Chunk, Document, EmbeddedChunk, Embedder, SplitOptions, VectorStore } from './types.js';
import { RecursiveCharacterSplitter } from './ingestor/splitter.js';

/**
 * Pipeline
 *
 * A chainable builder for the ingest → split → embed → store pipeline.
 * Created internally by `RagCore.ingest()`.
 *
 * @example
 * ```ts
 * await rag.ingest(doc).split({ chunkSize: 500 }).store();
 * ```
 */
export class Pipeline<TMeta extends Record<string, unknown> = Record<string, unknown>> {
    private document: Document<TMeta>;
    private chunks: Chunk<TMeta>[] | null = null;
    private readonly embedder: Embedder;
    private readonly vectorStore: VectorStore<TMeta>;
    private splitOptions: SplitOptions = {};

    constructor(
        document: Document<TMeta>,
        embedder: Embedder,
        vectorStore: VectorStore<TMeta>,
    ) {
        this.document = document;
        this.embedder = embedder;
        this.vectorStore = vectorStore;
    }

    /**
     * Configure how the document should be split into chunks.
     * If not called, uses smart defaults (500 chars, 50 overlap).
     */
    split(options: SplitOptions = {}): this {
        this.splitOptions = options;
        return this;
    }

    /**
     * Execute the pipeline: split → embed → store.
     * Returns the embedded chunks that were stored.
     */
    async store(): Promise<EmbeddedChunk<TMeta>[]> {
        // Step 1: Split
        const splitter = new RecursiveCharacterSplitter(this.splitOptions);
        this.chunks = splitter.split(this.document);

        if (this.chunks.length === 0) {
            return [];
        }

        // Step 2: Embed
        const texts = this.chunks.map((c) => c.content);
        const embeddings = await this.embedder.embed(texts);

        // Step 3: Combine chunks with embeddings
        const embeddedChunks: EmbeddedChunk<TMeta>[] = this.chunks.map((chunk, i) => ({
            ...chunk,
            embedding: embeddings[i],
        }));

        // Step 4: Store
        await this.vectorStore.upsert(embeddedChunks);

        return embeddedChunks;
    }
}
