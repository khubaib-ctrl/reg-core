import type { Chunk, Document, SplitOptions } from '../types.js';

/**
 * Generates a simple unique ID using timestamp + random suffix.
 */
function generateId(): string {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * RecursiveCharacterSplitter
 *
 * Splits text recursively using a hierarchy of separators, producing
 * chunks that respect natural text boundaries when possible.
 *
 * Separator priority: `\n\n` → `\n` → `. ` → ` ` → character-level
 *
 * @example
 * ```ts
 * const splitter = new RecursiveCharacterSplitter({ chunkSize: 500 });
 * const chunks = splitter.split(document);
 * ```
 */
export class RecursiveCharacterSplitter {
    private readonly chunkSize: number;
    private readonly chunkOverlap: number;
    private readonly separators: string[];

    constructor(options: SplitOptions = {}) {
        this.chunkSize = options.chunkSize ?? 500;
        this.chunkOverlap = options.chunkOverlap ?? 50;
        this.separators = options.separators ?? ['\n\n', '\n', '. ', ' ', ''];

        if (this.chunkOverlap >= this.chunkSize) {
            throw new Error('chunkOverlap must be less than chunkSize');
        }
    }

    /**
     * Split a document into chunks.
     */
    split<TMeta extends Record<string, unknown> = Record<string, unknown>>(
        document: Document<TMeta>,
    ): Chunk<TMeta>[] {
        const docId = document.id ?? generateId();
        const texts = this.splitText(document.content, this.separators);

        return texts.map((content, index) => ({
            id: `${docId}_chunk_${index}`,
            content,
            documentId: docId,
            index,
            metadata: document.metadata,
        }));
    }

    /**
     * Recursively split text using the separator hierarchy.
     */
    private splitText(text: string, separators: string[]): string[] {
        if (text.length <= this.chunkSize) {
            return text.trim() ? [text.trim()] : [];
        }

        // Find the best separator
        const separator = this.findSeparator(text, separators);
        const remainingSeparators = separators.slice(separators.indexOf(separator) + 1);

        // Split by the chosen separator
        const rawParts =
            separator === ''
                ? this.splitByCharacter(text)
                : text.split(separator);

        const chunks: string[] = [];
        let currentChunk = '';

        for (const part of rawParts) {
            const candidate = currentChunk
                ? currentChunk + separator + part
                : part;

            if (candidate.length <= this.chunkSize) {
                currentChunk = candidate;
            } else {
                // Current chunk is full — push it
                if (currentChunk.trim()) {
                    chunks.push(currentChunk.trim());
                }

                // If the part itself exceeds chunk size, recursively split it
                if (part.length > this.chunkSize && remainingSeparators.length > 0) {
                    const subChunks = this.splitText(part, remainingSeparators);
                    chunks.push(...subChunks);
                    currentChunk = '';
                } else {
                    // Start new chunk with overlap from previous
                    currentChunk = this.applyOverlap(currentChunk, part, separator);
                }
            }
        }

        // Push any remaining text
        if (currentChunk.trim()) {
            chunks.push(currentChunk.trim());
        }

        return chunks;
    }

    /**
     * Find the best (first usable) separator for the given text.
     */
    private findSeparator(text: string, separators: string[]): string {
        for (const sep of separators) {
            if (sep === '' || text.includes(sep)) {
                return sep;
            }
        }
        return '';
    }

    /**
     * Split text into characters (fallback when no separator works).
     */
    private splitByCharacter(text: string): string[] {
        const chunks: string[] = [];
        for (let i = 0; i < text.length; i += this.chunkSize - this.chunkOverlap) {
            chunks.push(text.slice(i, i + this.chunkSize));
        }
        return chunks;
    }

    /**
     * Apply overlap from the end of the previous chunk to the start of the new part.
     */
    private applyOverlap(previousChunk: string, newPart: string, separator: string): string {
        if (this.chunkOverlap === 0 || !previousChunk) {
            return newPart;
        }

        const overlapText = previousChunk.slice(-this.chunkOverlap);
        return overlapText + separator + newPart;
    }
}
