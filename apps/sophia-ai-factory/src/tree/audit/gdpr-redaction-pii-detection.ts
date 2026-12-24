/**
 * GDPR PII Detection and Email Redaction Utilities
 *
 * Pattern matchers and redaction helpers extracted from gdpr-redaction.ts
 * to keep that module under 200 lines.
 *
 * @module audit/gdpr-redaction-pii-detection
 */

import { PII_PATTERNS, containsPII, redactEmail } from './gdpr-pii-patterns'

export { PII_PATTERNS, containsPII, redactEmail }

type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

function redactObjectField(key: string, value: Json | undefined): Json {
  if (value === undefined) {
    return null
  }
  if (typeof value !== 'string') {
    return redactDetailsPII(value ?? null)
  }
  const lowerKey = key.toLowerCase()
  if (lowerKey.includes('email') || lowerKey.includes('phone') || lowerKey.includes('ssn')) {
    return '[REDACTED]'
  }
  return PII_PATTERNS.email.test(value) ? redactEmail(value) : value
}

/**
 * Recursively redact PII from a JSON details object
 *
 * @param details - Arbitrary JSON value to sanitize
 * @returns Sanitized JSON value with PII replaced
 */
export function redactDetailsPII(details: Json): Json {
  if (details === null || details === undefined) {
    return null
  }

  if (typeof details === 'string') {
    return PII_PATTERNS.email.test(details) ? redactEmail(details) : details
  }

  if (typeof details === 'number' || typeof details === 'boolean') {
    return details
  }

  if (Array.isArray(details)) {
    return details.map(item => redactDetailsPII(item ?? null))
  }

  // Object — check for known PII fields
  const redactedObj: Record<string, Json> = {}
  for (const [key, value] of Object.entries(details)) {
    redactedObj[key] = redactObjectField(key, value)
  }

  return redactedObj
}
