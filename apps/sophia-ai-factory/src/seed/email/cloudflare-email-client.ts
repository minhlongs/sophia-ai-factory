/**
 * Cloudflare Email Service Client (Seed Layer)
 *
 * 100% Cloudflare-native transactional email sender.
 * Priority:
 *   1. Native Workers `[[send_email]]` binding (`env.EMAIL.send(...)`) — zero API keys needed
 *   2. Optional Cloudflare Email Sending REST API (`CLOUDFLARE_EMAIL_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`)
 *   3. Safe dry-run fallback in local dev / unit tests when neither is configured
 *
 * Layer: seed
 * Allowed imports: @/seed/* and dynamic @opennextjs/cloudflare runtime binding
 *
 * @module seed/email/cloudflare-email-client
 */

import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';

export interface CloudflareEmailAddress {
  email: string;
  name?: string;
}

export interface CloudflareSendEmailPayload {
  to: string | string[];
  from: string | CloudflareEmailAddress;
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string | CloudflareEmailAddress;
  cc?: string | string[];
  bcc?: string | string[];
  headers?: Record<string, string>;
}

export interface CloudflareSendEmailResponse {
  messageId?: string;
}

export interface CloudflareSendEmailBinding {
  send(message: CloudflareSendEmailPayload): Promise<CloudflareSendEmailResponse>;
}

export interface SendCloudflareEmailParams {
  to: string | string[];
  from?: string;
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string;
  cc?: string | string[];
  bcc?: string | string[];
  headers?: Record<string, string>;
}

export interface SendCloudflareEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  provider: 'cloudflare-email' | 'dry-run';
}

const DEFAULT_FROM_ADDRESS = 'Sophia AI <noreply@mekongmind.com>';
const REST_TIMEOUT_MS = 10_000;

/**
 * Strip CR/LF control characters from header/address values to prevent header/MIME injection.
 */
export function sanitizeHeaderValue(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ').trim();
}

function sanitizeRecipients(value: string | string[]): string | string[] {
  return Array.isArray(value)
    ? value.map((item) => sanitizeHeaderValue(item))
    : sanitizeHeaderValue(value);
}

function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    const cleanKey = sanitizeHeaderValue(key);
    if (cleanKey) {
      clean[cleanKey] = sanitizeHeaderValue(value);
    }
  }
  return clean;
}

/**
 * Parse `"Display Name <email@domain>"`, `"<email@domain>"`, or bare `"email@domain"`
 * into Cloudflare Workers `{ email, name? }` structure.
 */
export function parseEmailAddress(raw: string): CloudflareEmailAddress {
  const trimmed = sanitizeHeaderValue(raw);
  const angleMatch = trimmed.match(/^(?:"?([^"<]*?)"?\s*)?<([^>\s]+@[^>\s]+)>$/);
  if (angleMatch) {
    const name = angleMatch[1]?.trim();
    const email = angleMatch[2].trim();
    return name ? { email, name } : { email };
  }
  return { email: trimmed };
}

/**
 * Escape HTML special characters when wrapping plain text into fallback `<pre>` markup.
 */
function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Lightweight HTML-to-plain-text fallback so every email includes both `html` and `text`.
 */
export function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Resolve Cloudflare Workers `EMAIL` binding via `@opennextjs/cloudflare`.
 * Returns null outside the Workers runtime (local dev, unit tests, CI).
 */
export async function getCloudflareEmailBinding(): Promise<CloudflareSendEmailBinding | null> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx.env as Record<string, unknown> | undefined;
    const binding = env?.EMAIL as Partial<CloudflareSendEmailBinding> | undefined;
    if (binding && typeof binding.send === 'function') {
      return binding as CloudflareSendEmailBinding;
    }
    return null;
  } catch {
    return null;
  }
}

function getRestCredentials(): { token: string; accountId: string } | null {
  const token = process.env.CLOUDFLARE_EMAIL_API_TOKEN?.trim();
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!token || !accountId) return null;
  return { token, accountId };
}

/**
 * Check whether Cloudflare Email Service is ready via Workers binding or REST API credentials.
 */
export async function isCloudflareEmailConfigured(): Promise<boolean> {
  const binding = await getCloudflareEmailBinding();
  if (binding) return true;
  return getRestCredentials() !== null;
}

/**
 * Resolve the verified default sender address (`EMAIL_FROM` > `CLOUDFLARE_EMAIL_FROM` > fallback).
 */
export function resolveDefaultFrom(from?: string): string {
  return (
    from?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    process.env.CLOUDFLARE_EMAIL_FROM?.trim() ||
    DEFAULT_FROM_ADDRESS
  );
}

/**
 * Format `"Display Name <bare@domain>"` safely even when `overrideFrom` or `EMAIL_FROM`
 * already includes a display name (avoids nested angle brackets).
 */
export function formatEmailFrom(displayName?: string | null, overrideFrom?: string): string {
  const resolved = resolveDefaultFrom(overrideFrom);
  const cleanDisplay = displayName ? sanitizeHeaderValue(displayName) : '';
  if (!cleanDisplay) return resolved;
  const bareEmail = parseEmailAddress(resolved).email;
  return `${cleanDisplay} <${bareEmail}>`;
}

async function sendViaWorkersBinding(
  binding: CloudflareSendEmailBinding,
  params: SendCloudflareEmailParams,
  parsedFrom: CloudflareEmailAddress,
  finalHtml: string,
  finalText: string,
): Promise<SendCloudflareEmailResult> {
  try {
    const cleanSubject = sanitizeHeaderValue(params.subject);
    const payload: CloudflareSendEmailPayload = {
      to: sanitizeRecipients(params.to),
      from: parsedFrom,
      subject: cleanSubject,
      html: finalHtml,
      text: finalText,
      ...(params.replyTo ? { replyTo: parseEmailAddress(params.replyTo) } : {}),
      ...(params.cc ? { cc: sanitizeRecipients(params.cc) } : {}),
      ...(params.bcc ? { bcc: sanitizeRecipients(params.bcc) } : {}),
      ...(params.headers ? { headers: sanitizeHeaders(params.headers) } : {}),
    };
    const res = await binding.send(payload);
    return {
      success: true,
      messageId: res?.messageId,
      provider: 'cloudflare-email',
    };
  } catch (err) {
    const message = toError(err).message;
    logger.warn('[cloudflare-email] Workers binding send failed', {
      subject: params.subject,
      error: message,
    });
    return {
      success: false,
      error: message,
      provider: 'cloudflare-email',
    };
  }
}

function buildRestReplyTo(replyTo?: string): { address: string; name: string } | string | undefined {
  if (!replyTo) return undefined;
  const parsed = parseEmailAddress(replyTo);
  return parsed.name ? { address: parsed.email, name: parsed.name } : parsed.email;
}

async function sendViaCloudflareRest(
  rest: { token: string; accountId: string },
  params: SendCloudflareEmailParams,
  parsedFrom: CloudflareEmailAddress,
  finalHtml: string,
  finalText: string,
): Promise<SendCloudflareEmailResult> {
  try {
    const restFrom = parsedFrom.name
      ? { address: parsedFrom.email, name: parsedFrom.name }
      : { address: parsedFrom.email };
    const restReplyTo = buildRestReplyTo(params.replyTo);
    const cleanSubject = sanitizeHeaderValue(params.subject);

    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(rest.accountId)}/email/sending/send`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rest.token}`,
        },
        body: JSON.stringify({
          to: sanitizeRecipients(params.to),
          from: restFrom,
          subject: cleanSubject,
          html: finalHtml,
          text: finalText,
          ...(restReplyTo ? { reply_to: restReplyTo } : {}),
          ...(params.cc ? { cc: sanitizeRecipients(params.cc) } : {}),
          ...(params.bcc ? { bcc: sanitizeRecipients(params.bcc) } : {}),
          ...(params.headers ? { headers: sanitizeHeaders(params.headers) } : {}),
        }),
        signal: AbortSignal.timeout(REST_TIMEOUT_MS),
      },
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      return {
        success: false,
        error: `Cloudflare Email REST ${res.status}: ${errBody.slice(0, 200)}`,
        provider: 'cloudflare-email',
      };
    }

    const data = (await res.json()) as {
      success?: boolean;
      result?: { message_id?: string; id?: string };
      errors?: Array<{ code?: number; message?: string }>;
    };
    if (data.success === false) {
      const msg = data.errors?.map((e) => e.message).filter(Boolean).join('; ') || 'Unknown REST error';
      return { success: false, error: msg, provider: 'cloudflare-email' };
    }

    const serverMessageId = data.result?.message_id ?? data.result?.id;
    return {
      success: true,
      messageId: serverMessageId || `cf-rest-${Date.now()}`,
      provider: 'cloudflare-email',
    };
  } catch (err) {
    return {
      success: false,
      error: toError(err).message,
      provider: 'cloudflare-email',
    };
  }
}

/**
 * Send a transactional email via Cloudflare Email Service.
 * Uses native Workers `env.EMAIL.send` first, optional Cloudflare REST API second,
 * and returns a clean dry-run result when neither is configured.
 */
export async function sendCloudflareEmail(
  params: SendCloudflareEmailParams,
): Promise<SendCloudflareEmailResult> {
  const parsedFrom = parseEmailAddress(resolveDefaultFrom(params.from));
  const finalHtml = params.html ?? `<pre>${escapeHtml(params.text ?? params.subject)}</pre>`;
  const finalText = params.text?.trim() || stripHtmlToText(finalHtml) || params.subject;

  const binding = await getCloudflareEmailBinding();
  if (binding) {
    return sendViaWorkersBinding(binding, params, parsedFrom, finalHtml, finalText);
  }

  const rest = getRestCredentials();
  if (rest) {
    return sendViaCloudflareRest(rest, params, parsedFrom, finalHtml, finalText);
  }

  return {
    success: false,
    error: 'Cloudflare Email Service not configured',
    provider: 'dry-run',
  };
}
