import type { Ranker, SearchResult } from '../types.js';

/**
 * Configuration for the Cohere Ranker.
 */
export interface CohereRankerConfig {
    /** Cohere API key. */
    apiKey: string;
    /** Model to use for re-ranking. @default 'rerank-english-v3.0' */
    model?: string;
    /** Number of top results to return after re-ranking. */
    topN?: number;
}

/**
 * CohereRanker
 *
 * Re-ranks search results using the Cohere Rerank API for improved precision.
 * Uses native `fetch` — zero dependencies.
 *
 * @example
 * ```ts
 * const ranker = new CohereRanker({ apiKey: '...' });
 * const reranked = await ranker.rerank('my query', searchResults);
 * ```
 */
export class CohereRanker implements Ranker {
    private readonly apiKey: string;
    private readonly model: string;
    private readonly topN?: number;

    constructor(config: CohereRankerConfig) {
        if (!config.apiKey) {
            throw new Error('CohereRanker: apiKey is required');
        }
        this.apiKey = config.apiKey;
        this.model = config.model ?? 'rerank-english-v3.0';
        this.topN = config.topN;
    }

    async rerank<TMeta extends Record<string, unknown> = Record<string, unknown>>(
        query: string,
        results: SearchResult<TMeta>[],
    ): Promise<SearchResult<TMeta>[]> {
        if (results.length === 0) return [];

        const documents = results.map((r) => r.chunk.content);

        const response = await fetch('https://api.cohere.com/v2/rerank', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify({
                query,
                documents,
                model: this.model,
                top_n: this.topN ?? results.length,
            }),
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Cohere Rerank API error (${response.status}): ${error}`);
        }

        const data = (await response.json()) as {
            results: Array<{ index: number; relevance_score: number }>;
        };

        // Map back to SearchResults with updated scores
        return data.results.map((item) => ({
            chunk: results[item.index].chunk,
            score: item.relevance_score,
        }));
    }
}
