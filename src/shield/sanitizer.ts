/**
 * Sanitize input text by removing control characters and normalizing unicode.
 *
 * - Strips ASCII control characters (0x00–0x1F, 0x7F) except \n and \t
 * - Normalizes unicode to NFC form
 * - Collapses excessive whitespace
 */
export function sanitize(input: string): string {
    return input
        // Remove ASCII control characters except newline and tab
        // eslint-disable-next-line no-control-regex
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
        // Normalize unicode
        .normalize('NFC')
        // Collapse multiple spaces into one
        .replace(/ {2,}/g, ' ')
        // Collapse more than 2 consecutive newlines
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

/**
 * Truncate input text to a maximum length, appending an indicator if truncated.
 */
export function truncate(input: string, maxLength: number): string {
    if (input.length <= maxLength) return input;
    return input.slice(0, maxLength - 3) + '...';
}
