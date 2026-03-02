import type { Embedder } from '../types.js';

/**
 * Configuration for the OpenAI Embedder.
 */
export interface OpenAIEmbedderConfig {
    /** OpenAI API key. */
    apiKey: string;
    /** Model to use for embeddings. @default 'text-embedding-3-small' */
    model?: string;
    /** Base URL for the OpenAI API. @default 'https://api.openai.com/v1' */
    baseUrl?: string;
}

/**
 * OpenAIEmbedder
 *
 * Generates embeddings using the OpenAI Embeddings API.
 * Uses native `fetch` — zero dependencies.
 *
 * @example
 * ```ts
 * const embedder = new OpenAIEmbedder({ apiKey: 'sk-...' });
 * const vectors = await embedder.embed(['Hello world']);
 * ```
 */
export class OpenAIEmbedder implements Embedder {
    private readonly apiKey: string;
    private readonly model: string;
    private readonly baseUrl: string;

    constructor(config: OpenAIEmbedderConfig) {
        if (!config.apiKey) {
            throw new Error('OpenAIEmbedder: apiKey is required');
        }
        this.apiKey = config.apiKey;
        this.model = config.model ?? 'text-embedding-3-small';
        this.baseUrl = config.baseUrl ?? 'https://api.openai.com/v1';
    }

    async embed(texts: string[]): Promise<number[][]> {
        const response = await fetch(`${this.baseUrl}/embeddings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify({
                input: texts,
                model: this.model,
            }),
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`OpenAI Embeddings API error (${response.status}): ${error}`);
        }

        const data = (await response.json()) as {
            data: Array<{ embedding: number[]; index: number }>;
        };

        // Sort by index to maintain order
        return data.data
            .sort((a, b) => a.index - b.index)
            .map((item) => item.embedding);
    }

    async embedQuery(text: string): Promise<number[]> {
        const [embedding] = await this.embed([text]);
        return embedding;
    }
}
