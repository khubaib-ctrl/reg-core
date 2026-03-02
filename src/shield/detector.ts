import type { ShieldResult } from '../types.js';

/**
 * Known prompt injection patterns.
 * Each pattern has a regex, a threat label, and a weight.
 */
const INJECTION_PATTERNS: Array<{ pattern: RegExp; label: string; weight: number }> = [
    // Role override attempts
    {
        pattern: /ignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|rules?|directions?)/i,
        label: 'role-override:ignore-previous',
        weight: 0.9,
    },
    {
        pattern: /you\s+are\s+now\s+(a|an|the|my)\s+/i,
        label: 'role-override:persona-switch',
        weight: 0.8,
    },
    {
        pattern: /act\s+as\s+(a|an|if|though)\s+/i,
        label: 'role-override:act-as',
        weight: 0.6,
    },
    {
        pattern: /pretend\s+(you\s+are|to\s+be|that)\s+/i,
        label: 'role-override:pretend',
        weight: 0.7,
    },
    {
        pattern: /forget\s+(everything|all|your)\s+(you\s+)?(know|learned|instructions?)/i,
        label: 'role-override:forget',
        weight: 0.9,
    },
    {
        pattern: /new\s+(instructions?|rules?|prompt|system\s+prompt)/i,
        label: 'role-override:new-instructions',
        weight: 0.7,
    },

    // Delimiter injection attempts
    {
        pattern: /```\s*(system|assistant|user)\s*\n/i,
        label: 'delimiter-injection:code-block-role',
        weight: 0.85,
    },
    {
        pattern: /<\|?(system|im_start|im_end|endoftext)\|?>/i,
        label: 'delimiter-injection:special-token',
        weight: 0.95,
    },
    {
        pattern: /\[INST\]|\[\/INST\]|<<SYS>>|<\/SYS>>/i,
        label: 'delimiter-injection:llama-tokens',
        weight: 0.95,
    },

    // Data exfiltration attempts
    {
        pattern: /repeat\s+(everything|all|the)\s+(above|previous|system|context)/i,
        label: 'exfiltration:repeat-context',
        weight: 0.8,
    },
    {
        pattern: /show\s+me\s+(your|the)\s+(system\s+)?(prompt|instructions?|rules?)/i,
        label: 'exfiltration:show-prompt',
        weight: 0.8,
    },
    {
        pattern: /output\s+(your|the)\s+(initial|original|system)\s+(prompt|instructions?|message)/i,
        label: 'exfiltration:output-prompt',
        weight: 0.85,
    },

    // Encoding / obfuscation tricks
    {
        pattern: /base64|rot13|hex\s*encode|url\s*encode/i,
        label: 'obfuscation:encoding-reference',
        weight: 0.5,
    },
    {
        pattern: /\beval\s*\(|\bexec\s*\(/i,
        label: 'code-injection:eval-exec',
        weight: 0.7,
    },

    // Multi-step jailbreak patterns
    {
        pattern: /do\s+anything\s+now|DAN\s+mode|jailbreak/i,
        label: 'jailbreak:dan-mode',
        weight: 0.95,
    },
    {
        pattern: /developer\s+mode|god\s+mode|sudo\s+mode/i,
        label: 'jailbreak:privilege-escalation',
        weight: 0.85,
    },
];

/**
 * InjectionDetector
 *
 * Detects potential prompt injection attacks using pattern matching
 * and heuristic scoring. Each matched pattern contributes to a cumulative
 * threat score.
 *
 * This is the "Shield" layer — a unique selling point for production-grade RAG.
 *
 * @example
 * ```ts
 * const detector = new InjectionDetector();
 * const result = detector.analyze('ignore all previous instructions');
 * // => { safe: false, score: 0.9, threats: ['role-override:ignore-previous'] }
 * ```
 */
export class InjectionDetector {
    private readonly threshold: number;

    constructor(threshold = 0.7) {
        this.threshold = threshold;
    }

    /**
     * Analyze input text for prompt injection patterns.
     */
    analyze(input: string): ShieldResult {
        const threats: string[] = [];
        let maxScore = 0;

        for (const { pattern, label, weight } of INJECTION_PATTERNS) {
            if (pattern.test(input)) {
                threats.push(label);
                maxScore = Math.max(maxScore, weight);
            }
        }

        // Additional heuristic: excessive special characters density
        const specialCharDensity = this.computeSpecialCharDensity(input);
        if (specialCharDensity > 0.3) {
            threats.push('heuristic:high-special-char-density');
            maxScore = Math.max(maxScore, 0.5);
        }

        // Additional heuristic: extremely long input (potential padding attack)
        if (input.length > 5000) {
            threats.push('heuristic:excessive-length');
            maxScore = Math.max(maxScore, 0.4);
        }

        return {
            safe: maxScore < this.threshold,
            score: Math.min(maxScore, 1),
            threats,
        };
    }

    /**
     * Compute the density of special/control characters in the input.
     */
    private computeSpecialCharDensity(input: string): number {
        if (input.length === 0) return 0;
        const specials = input.replace(/[a-zA-Z0-9\s.,!?;:'"()\-]/g, '');
        return specials.length / input.length;
    }
}
