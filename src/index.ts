// ============================================================
// rag-core — Public API
// Minimal, elegant RAG framework for TypeScript
// ============================================================

// Core
export { RagCore } from './core.js';
export { Pipeline } from './pipeline.js';

// Types
export type {
    Chunk,
    Document,
    EmbeddedChunk,
    Embedder,
    QueryOptions,
    RagCoreConfig,
    Ranker,
    SearchResult,
    ShieldConfig,
    ShieldResult,
    SplitOptions,
    VectorStore,
} from './types.js';

// Ingestor
export { RecursiveCharacterSplitter } from './ingestor/index.js';

// Embedders
export { OpenAIEmbedder, CohereEmbedder } from './embedder/index.js';
export type { OpenAIEmbedderConfig, CohereEmbedderConfig } from './embedder/index.js';

// Store
export { MemoryStore } from './store/index.js';

// Ranker
export { CohereRanker } from './ranker/index.js';
export type { CohereRankerConfig } from './ranker/index.js';

// Shield
export { InjectionDetector } from './shield/detector.js';
export { sanitize, truncate } from './shield/sanitizer.js';
