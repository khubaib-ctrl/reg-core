import { describe, it, expect } from 'vitest';
import { RecursiveCharacterSplitter } from '../src/ingestor/splitter';
import type { Document } from '../src/types';

describe('RecursiveCharacterSplitter', () => {
    it('should return the full text as a single chunk if under chunkSize', () => {
        const splitter = new RecursiveCharacterSplitter({ chunkSize: 100 });
        const doc: Document = { content: 'Hello, world!' };
        const chunks = splitter.split(doc);

        expect(chunks).toHaveLength(1);
        expect(chunks[0].content).toBe('Hello, world!');
        expect(chunks[0].index).toBe(0);
    });

    it('should split on paragraph boundaries when possible', () => {
        const splitter = new RecursiveCharacterSplitter({ chunkSize: 50, chunkOverlap: 0 });
        const doc: Document = {
            content: 'First paragraph here.\n\nSecond paragraph here.\n\nThird paragraph here.',
        };
        const chunks = splitter.split(doc);

        expect(chunks.length).toBeGreaterThanOrEqual(2);
        expect(chunks[0].content).toContain('First');
    });

    it('should split on newlines if paragraphs are too long', () => {
        const text = Array(10).fill('This is a line of text.').join('\n');
        const splitter = new RecursiveCharacterSplitter({ chunkSize: 80, chunkOverlap: 0 });
        const chunks = splitter.split({ content: text });

        expect(chunks.length).toBeGreaterThan(1);
        for (const chunk of chunks) {
            expect(chunk.content.length).toBeLessThanOrEqual(100); // allow some tolerance
        }
    });

    it('should preserve document metadata on chunks', () => {
        const splitter = new RecursiveCharacterSplitter({ chunkSize: 20, chunkOverlap: 0 });
        const doc: Document<{ source: string }> = {
            id: 'doc-1',
            content: 'Short text. Another sentence. Yet more text here.',
            metadata: { source: 'test' },
        };
        const chunks = splitter.split(doc);

        for (const chunk of chunks) {
            expect(chunk.documentId).toBe('doc-1');
            expect(chunk.metadata?.source).toBe('test');
        }
    });

    it('should throw if chunkOverlap >= chunkSize', () => {
        expect(() => {
            new RecursiveCharacterSplitter({ chunkSize: 50, chunkOverlap: 50 });
        }).toThrow('chunkOverlap must be less than chunkSize');
    });

    it('should handle empty content', () => {
        const splitter = new RecursiveCharacterSplitter();
        const chunks = splitter.split({ content: '' });
        expect(chunks).toHaveLength(0);
    });

    it('should assign sequential indices to chunks', () => {
        const text = Array(20).fill('Word').join(' ');
        const splitter = new RecursiveCharacterSplitter({ chunkSize: 30, chunkOverlap: 0 });
        const chunks = splitter.split({ content: text });

        chunks.forEach((chunk, i) => {
            expect(chunk.index).toBe(i);
        });
    });
});
