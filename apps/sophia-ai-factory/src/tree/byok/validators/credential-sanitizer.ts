/**
 * Credential Sanitization and Base64 Utilities
 * Layer: TREE (Business Logic)
 */

import { bytesToBase64 } from '../crypto/types';
import type { ValidatorResult } from './types';

const ZERO_WIDTH_AND_BOM_RE = new RegExp('[\\u200B-\\u200D\\uFEFF]', 'g');
const CONTROL_CHARS_RE = /[\x00-\x1F\x7F-\x9F]/g;

/**
 * Strips all control characters (ASCII 0-31, 127), C1 controls (80-9F),
 * zero-width spaces (u200B-u200D), and BOM (uFEFF), then trims leading
 * and trailing whitespace (including Unicode whitespaces like non-breaking space).
 */
export function sanitizeCredential(value: string): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(ZERO_WIDTH_AND_BOM_RE, '')
    .replace(CONTROL_CHARS_RE, '')
    .trim();
}

/** Encode the UTF-8 bytes consistently in the browser and Worker. */
export function safeBase64(value: string): string {
  return bytesToBase64(new TextEncoder().encode(value));
}

/** Masked UI placeholders are never replacement credentials, including opaque tokens. */
export function isMaskedCredential(value: string): boolean {
  return /\*{3}|[•●…]|\.{3}/u.test(value);
}

export function shortFail(): ValidatorResult {
  return { ok: false, errorKey: 'byok.validate.too_short' };
}
