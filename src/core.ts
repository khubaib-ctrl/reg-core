import type {
    Document,
    EmbeddedChunk,
    QueryOptions,
    RagCoreConfig,
    SearchResult,
    ShieldConfig,
    ShieldResult,
} from './types.js';
import { Pipeline } from './pipeline.js';
import { InjectionDetector } from './shield/detector.js';
import { sanitize, truncate } from './shield/sanitizer.js';

/**
 * RagCore
 *
 * The main entry point for the rag-core framework.
 * Orchestrates document ingestion, embedding, storage, retrieval,
 * re-ranking, and prompt safety — all with a clean, chainable API.
 *
 * @example
 * ```ts
 * import { RagCore, OpenAIEmbedder, MemoryStore } from 'rag-core';
 *
 * const rag = new RagCore({
 *   embedder: new OpenAIEmbedder({ apiKey: '...' }),
 *   vectorStore: new MemoryStore(),
 *   shield: { detectInjection: true },
 * });
 *
 * // Ingest a document
 * await rag.ingest({ content: 'My document text...' }).split({ chunkSize: 500 }).store();
 *
 * // Query
 * const results = await rag.query('How does X work?', { rerank: true });
 * ```
 *
 * @template TMeta - The shape of custom metadata attached to documents.
 */
export class RagCore<TMeta extends Record<string, unknown> = Record<string, unknown>> {
    private readonly config: RagCoreConfig<TMeta>;
    private readonly detector: InjectionDetector | null;
    private readonly shieldConfig: ShieldConfig;

    constructor(config: RagCoreConfig<TMeta>) {
        this.config = config;

        // Initialize shield
        if (config.shield === false) {
            this.detector = null;
            this.shieldConfig = { detectInjection: false };
        } else {
            const shieldOpts: ShieldConfig = {
                detectInjection: true,
                threshold: 0.7,
                maxInputLength: 10000,
                ...config.shield,
            };
            this.shieldConfig = shieldOpts;
            this.detector = shieldOpts.detectInjection
                ? new InjectionDetector(shieldOpts.threshold)
                : null;
        }
    }

    /**
     * Start an ingestion pipeline for a document.
     * Chain `.split()` and `.store()` to complete the pipeline.
     *
     * @param document - The document to ingest.
     * @returns A chainable Pipeline instance.
     */
    ingest(document: Document<TMeta>): Pipeline<TMeta> {
        return new Pipeline(document, this.config.embedder, this.config.vectorStore);
    }

    /**
     * Ingest multiple documents at once.
     * Each document goes through the full split → embed → store pipeline.
     *
     * @param documents - Array of documents to ingest.
     * @param splitOptions - Optional split configuration applied to all documents.
     * @returns All embedded chunks that were stored.
     */
    async ingestMany(
        documents: Document<TMeta>[],
        splitOptions?: { chunkSize?: number; chunkOverlap?: number },
    ): Promise<EmbeddedChunk<TMeta>[]> {
        const allChunks: EmbeddedChunk<TMeta>[] = [];

        for (const doc of documents) {
            const pipeline = this.ingest(doc).split(splitOptions ?? {});
            const chunks = await pipeline.store();
            allChunks.push(...chunks);
        }

        return allChunks;
    }

    /**
     * Query the RAG pipeline.
     *
     * 1. Optionally runs the Shield layer on the query
     * 2. Embeds the query
     * 3. Searches the vector store
     * 4. Optionally re-ranks results
     *
     * @param question - The natural language query.
     * @param options - Query configuration.
     * @returns Sorted search results.
     * @throws Error if the shield detects a prompt injection.
     */
    async query(question: string, options: QueryOptions = {}): Promise<SearchResult<TMeta>[]> {
        const { topK = 5, rerank = false, shield = true } = options;

        // Step 0: Sanitize input
        let sanitizedQuery = sanitize(question);
        if (this.shieldConfig.maxInputLength) {
            sanitizedQuery = truncate(sanitizedQuery, this.shieldConfig.maxInputLength);
        }

        // Step 1: Shield check
        if (shield && this.detector) {
            const result = this.shield(sanitizedQuery);
            if (!result.safe) {
                throw new Error(
                    `[rag-core] Shield blocked query (score: ${result.score.toFixed(2)}). ` +
                    `Threats: ${result.threats.join(', ')}`,
                );
            }
        }

        // Step 2: Embed query
        const queryEmbedding = await this.config.embedder.embedQuery(sanitizedQuery);

        // Step 3: Vector search
        // Fetch more results than needed if re-ranking
        const searchK = rerank ? Math.min(topK * 3, 50) : topK;
        let results = await this.config.vectorStore.search(queryEmbedding, searchK);

        // Step 4: Re-rank (if enabled and ranker is configured)
        if (rerank && this.config.ranker && results.length > 0) {
            results = await this.config.ranker.rerank(sanitizedQuery, results);
            results = results.slice(0, topK);
        }

        return results;
    }

    /**
     * Run the shield layer manually on any input.
     * Useful for pre-checking user inputs before sending them to an LLM.
     */
    shield(input: string): ShieldResult {
        if (!this.detector) {
            return { safe: true, score: 0, threats: [] };
        }
        return this.detector.analyze(input);
    }
}
