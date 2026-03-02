import type { EmbeddedChunk, SearchResult, VectorStore } from '../types.js';

/**
 * MemoryStore
 *
 * In-memory vector store with cosine similarity search.
 * Perfect for development, testing, and small-scale applications.
 * Zero external dependencies — pure math.
 *
 * @example
 * ```ts
 * const store = new MemoryStore();
 * await store.upsert(embeddedChunks);
 * const results = await store.search(queryVector, 5);
 * ```
 */
export class MemoryStore<TMeta extends Record<string, unknown> = Record<string, unknown>>
    implements VectorStore<TMeta> {
    private chunks: Map<string, EmbeddedChunk<TMeta>> = new Map();

    async upsert(chunks: EmbeddedChunk<TMeta>[]): Promise<void> {
        for (const chunk of chunks) {
            this.chunks.set(chunk.id, chunk);
        }
    }

    async search(query: number[], topK: number): Promise<SearchResult<TMeta>[]> {
        const results: SearchResult<TMeta>[] = [];

        for (const chunk of this.chunks.values()) {
            const score = cosineSimilarity(query, chunk.embedding);
            results.push({
                chunk: {
                    id: chunk.id,
                    content: chunk.content,
                    documentId: chunk.documentId,
                    index: chunk.index,
                    metadata: chunk.metadata,
                },
                score,
            });
        }

        // Sort by score descending and return top-k
        return results.sort((a, b) => b.score - a.score).slice(0, topK);
    }

    /** Remove all stored chunks. */
    clear(): void {
        this.chunks.clear();
    }

    /** Get the number of stored chunks. */
    get size(): number {
        return this.chunks.size;
    }
}

// ============================================================
// Math Utilities (zero dependencies)
// ============================================================

/**
 * Compute cosine similarity between two vectors.
 * Returns a value between -1 and 1, where 1 means identical direction.
 */
function cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
        throw new Error(
            `Vector dimension mismatch: ${a.length} vs ${b.length}`,
        );
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) return 0;

    return dotProduct / denominator;
}
