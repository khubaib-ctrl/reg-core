import type { Embedder } from '../types.js';

/**
 * Configuration for the Cohere Embedder.
 */
export interface CohereEmbedderConfig {
    /** Cohere API key. */
    apiKey: string;
    /** Model to use. @default 'embed-english-v3.0' */
    model?: string;
    /** Input type for the embedding. @default 'search_document' */
    inputType?: 'search_document' | 'search_query' | 'classification' | 'clustering';
}

/**
 * CohereEmbedder
 *
 * Generates embeddings using the Cohere Embed API.
 * Uses native `fetch` — zero dependencies.
 *
 * @example
 * ```ts
 * const embedder = new CohereEmbedder({ apiKey: '...' });
 * const vectors = await embedder.embed(['Hello world']);
 * ```
 */
export class CohereEmbedder implements Embedder {
    private readonly apiKey: string;
    private readonly model: string;
    private readonly inputType: string;

    constructor(config: CohereEmbedderConfig) {
        if (!config.apiKey) {
            throw new Error('CohereEmbedder: apiKey is required');
        }
        this.apiKey = config.apiKey;
        this.model = config.model ?? 'embed-english-v3.0';
        this.inputType = config.inputType ?? 'search_document';
    }

    async embed(texts: string[]): Promise<number[][]> {
        const response = await fetch('https://api.cohere.com/v2/embed', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify({
                texts,
                model: this.model,
                input_type: this.inputType,
                embedding_types: ['float'],
            }),
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Cohere Embed API error (${response.status}): ${error}`);
        }

        const data = (await response.json()) as {
            embeddings: { float: number[][] };
        };

        return data.embeddings.float;
    }

    async embedQuery(text: string): Promise<number[]> {
        // For queries, use 'search_query' input type
        const originalInputType = this.inputType;
        (this as any).inputType = 'search_query';
        const [embedding] = await this.embed([text]);
        (this as any).inputType = originalInputType;
        return embedding;
    }
}
