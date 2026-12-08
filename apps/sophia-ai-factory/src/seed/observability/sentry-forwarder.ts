/**
 * Minimal Sentry HTTP Forwarder
 * Fire-and-forget error forwarding to Sentry's envelope API endpoint.
 * PII policy: strips email, payment_id; keeps purchase_id and user_id.
 * @module lib/observability/sentry-forwarder
 */

import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker'
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind'
import { scrubTelegramTelemetry } from './telegram-telemetry-filter'

export interface SentryForwardEvent {
  level: 'error' | 'warning'
  message: string
  tags?: Record<string, string>
  extra?: Record<string, unknown>
}

const ALLOWED_EXTRA_KEYS = new Set([
  'userId', 'purchaseId', 'videoId', 'sku', 'stage',
  'cronName', 'orphanCount', 'attemptCount', 'provider',
])

const SENSITIVE_TAG_KEY = /token|secret|password|key|auth|email|phone|payment/i
const MAX_SCRUB_DEPTH = 10

function scrubValue(
  value: unknown,
  seen: WeakSet<object> = new WeakSet<object>(),
  depth: number = 0,
): unknown {
  if (typeof value === 'string') return scrubTelegramTelemetry(value)
  if (!value || typeof value !== 'object') return value
  if (seen.has(value)) return '[Circular]'
  if (depth >= MAX_SCRUB_DEPTH) return '[Truncated]'
  seen.add(value)
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item, seen, depth + 1))
  }
  const copy: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    copy[k] = SENSITIVE_TAG_KEY.test(k) ? '[Filtered]' : scrubValue(v, seen, depth + 1)
  }
  return copy
}

function scrubTags(tags?: Record<string, string>): Record<string, string> | undefined {
  if (!tags) return undefined
  const cleaned: Record<string, string> = {}
  for (const [key, value] of Object.entries(tags)) {
    if (SENSITIVE_TAG_KEY.test(key)) continue
    cleaned[key] = typeof value === 'string' ? scrubTelegramTelemetry(value) : String(value)
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined
}

/** Remove PII fields, restrict to allowlist, and scrub string values for embedded secrets. */
export function stripPii(
  extra?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!extra) return undefined
  const cleaned: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(extra)) {
    if (ALLOWED_EXTRA_KEYS.has(key)) cleaned[key] = scrubValue(value)
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined
}

/** Parse the project ID from a Sentry DSN like https://key@o123.ingest.sentry.io/456 */
export function parseSentryProjectId(dsn: string): string | null {
  try {
    const url = new URL(dsn)
    const parts = url.pathname.split('/').filter(Boolean)
    return parts[parts.length - 1] ?? null
  } catch {
    return null
  }
}

/** Parse the store endpoint base from a DSN. */
export function parseSentryEndpoint(dsn: string): string | null {
  try {
    const url = new URL(dsn)
    const projectId = parseSentryProjectId(dsn)
    return projectId ? `${url.protocol}//${url.host}` : null
  } catch {
    return null
  }
}

/** Build the X-Sentry-Auth header value. */
export function buildSentryAuthHeader(dsn: string): string | null {
  try {
    const url = new URL(dsn)
    return url.username
      ? `Sentry sentry_version=7, sentry_key=${url.username}, sentry_client=sophia-http-forwarder/1`
      : null
  } catch {
    return null
  }
}

/**
 * Forward an event to Sentry via direct HTTP POST.
 * Fire-and-forget: caller does NOT await — errors are silently swallowed.
 */
export async function forwardToSentry(evt: SentryForwardEvent): Promise<void> {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN ?? process.env.SENTRY_DSN
  if (!dsn) return

  const endpoint = parseSentryEndpoint(dsn)
  const projectId = parseSentryProjectId(dsn)
  const authHeader = buildSentryAuthHeader(dsn)
  if (!endpoint || !projectId || !authHeader) return

  try {
    if (!shouldAllowRequest('sentry')) return

    const body = JSON.stringify({
      level: evt.level,
      message: scrubTelegramTelemetry(evt.message),
      tags: scrubTags(evt.tags),
      extra: stripPii(evt.extra),
      timestamp: new Date().toISOString(),
      platform: 'javascript',
      logger: 'sophia.forwarder',
    })

    const envelopeHeader = JSON.stringify({
      dsn,
      sdk: { name: 'sophia-http-forwarder', version: '1' },
    })
    const itemHeader = JSON.stringify({ type: 'event', content_type: 'application/json' })
    const envelope = `${envelopeHeader}\n${itemHeader}\n${body}`

    const response = await fetch(`${endpoint}/api/${projectId}/envelope/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-sentry-envelope', 'X-Sentry-Auth': authHeader },
      body: envelope,
      signal: AbortSignal.timeout(2000),
    })
    if (response && !response.ok) {
      recordFailure('sentry', classifyHttpStatus(response.status))
      return
    }
    recordSuccess('sentry')
  } catch (error) {
    recordFailure('sentry', classifyError(error))
  }
}
