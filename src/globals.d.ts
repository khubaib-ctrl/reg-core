/**
 * Global type declarations for rag-core.
 *
 * Node 18+ ships with native `fetch`, but TypeScript's 'ES2022' lib
 * doesn't include it. We declare the minimal subset we use here.
 */

declare global {
    // We rely on the native `fetch` available in Node 18+.
    // This declaration ensures TypeScript is aware of it without
    // pulling in the full DOM lib.
    function fetch(input: string | URL, init?: RequestInit): Promise<Response>;

    interface RequestInit {
        method?: string;
        headers?: Record<string, string>;
        body?: string;
    }

    interface Response {
        ok: boolean;
        status: number;
        text(): Promise<string>;
        json(): Promise<any>;
    }
}

export { };
