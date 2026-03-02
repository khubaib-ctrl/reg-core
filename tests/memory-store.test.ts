import { describe, it, expect } from 'vitest';
import { MemoryStore } from '../src/store/memory';
import type { EmbeddedChunk } from '../src/types';

describe('MemoryStore', () => {
    const createChunk = (
        id: string,
        content: string,
        embedding: number[],
    ): EmbeddedChunk => ({
        id,
        content,
        documentId: 'doc-1',
        index: 0,
        embedding,
    });

    it('should store and retrieve chunks', async () => {
        const store = new MemoryStore();
        await store.upsert([
            createChunk('a', 'hello', [1, 0, 0]),
            createChunk('b', 'world', [0, 1, 0]),
        ]);

        expect(store.size).toBe(2);
    });

    it('should return results sorted by cosine similarity', async () => {
        const store = new MemoryStore();
        await store.upsert([
            createChunk('a', 'very similar', [0.9, 0.1, 0]),
            createChunk('b', 'somewhat similar', [0.5, 0.5, 0]),
            createChunk('c', 'not similar', [0, 0, 1]),
        ]);

        const results = await store.search([1, 0, 0], 3);

        expect(results).toHaveLength(3);
        expect(results[0].chunk.id).toBe('a');
        expect(results[0].score).toBeGreaterThan(results[1].score);
        expect(results[1].score).toBeGreaterThan(results[2].score);
    });

    it('should respect the topK parameter', async () => {
        const store = new MemoryStore();
        await store.upsert([
            createChunk('a', 'one', [1, 0, 0]),
            createChunk('b', 'two', [0, 1, 0]),
            createChunk('c', 'three', [0, 0, 1]),
        ]);

        const results = await store.search([1, 0, 0], 1);
        expect(results).toHaveLength(1);
        expect(results[0].chunk.id).toBe('a');
    });

    it('should overwrite chunks with the same ID on upsert', async () => {
        const store = new MemoryStore();
        await store.upsert([createChunk('a', 'original', [1, 0, 0])]);
        await store.upsert([createChunk('a', 'updated', [0, 1, 0])]);

        expect(store.size).toBe(1);
        const results = await store.search([0, 1, 0], 1);
        expect(results[0].chunk.content).toBe('updated');
    });

    it('should clear all chunks', async () => {
        const store = new MemoryStore();
        await store.upsert([createChunk('a', 'test', [1, 0, 0])]);
        expect(store.size).toBe(1);

        store.clear();
        expect(store.size).toBe(0);
    });

    it('should handle zero vectors gracefully', async () => {
        const store = new MemoryStore();
        await store.upsert([createChunk('a', 'zero', [0, 0, 0])]);

        const results = await store.search([1, 0, 0], 1);
        expect(results).toHaveLength(1);
        expect(results[0].score).toBe(0);
    });

    it('should throw on dimension mismatch', async () => {
        const store = new MemoryStore();
        await store.upsert([createChunk('a', 'test', [1, 0, 0])]);

        await expect(store.search([1, 0], 1)).rejects.toThrow('Vector dimension mismatch');
    });
});
