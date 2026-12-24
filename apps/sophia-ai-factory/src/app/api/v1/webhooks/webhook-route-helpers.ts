/**
 * Validation and RBAC helpers for /api/v1/webhooks route.
 * @module app/api/v1/webhooks/webhook-route-helpers
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { D1Database } from '@/seed/db/client';
import { getCurrentUser, getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { canConfigureWebhooks } from '@/tree/rbac/permissions';
import type { OrgRole } from '@/seed/types/rbac-matrix';

export const WebhookIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid webhook id');

function isPrivateOrReservedHost(rawHost: string): boolean {
  const host = rawHost.toLowerCase().replace(/\.+$/, '').replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (
    /^0\./.test(host) ||
    /^10\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
    /^127\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^(22[4-9]|23\d)\./.test(host) ||
    /^(24\d|25[0-5])\./.test(host)
  ) {
    return true;
  }
  return (
    host === '::' ||
    host === '::1' ||
    host.startsWith('::ffff:') ||
    host.startsWith('64:ff9b:') ||
    /^f[cd][0-9a-f]{2}:/.test(host) ||
    /^fe[89ab][0-9a-f]:/.test(host) ||
    /^ff[0-9a-f]{2}:/.test(host)
  );
}

export function isSafeWebhookHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    return !isPrivateOrReservedHost(parsed.hostname);
  } catch {
    return false;
  }
}

export const CreateEndpointSchema = z.object({
  orgId: z.string().trim().min(1).max(128).optional(),
  url: z.string().trim().max(2048).url().refine(isSafeWebhookHttpsUrl, {
    message: 'INVALID_WEBHOOK_URL: Webhook URL must use HTTPS and target a public host',
  }),
  events: z
    .array(z.string().trim().min(1).max(64))
    .min(1, { message: 'Must subscribe to at least one event' })
    .max(20),
  description: z.string().trim().max(256).optional().default(''),
  secret: z.string().min(16).max(256).optional(),
});

export type CreatePayload = z.infer<typeof CreateEndpointSchema>;

/**
 * Resolves authenticated user from request headers or session cookies.
 */
export async function resolveRequestUser(req: NextRequest) {
  try {
    const user = await getCurrentUserFromHeaders(req.headers);
    if (user) return user;
  } catch {
    // Ignore and fallback to cookie session
  }
  return getCurrentUser();
}

/**
 * Validates request payload against CreateEndpointSchema.
 */
export function parseCreatePayload(
  body: unknown,
): { ok: true; data: CreatePayload } | { ok: false; response: Response } {
  const parsed = CreateEndpointSchema.safeParse(body);
  if (!parsed.success) {
    const isUrlError = parsed.error.issues.some((i) => i.message.includes('INVALID_WEBHOOK_URL'));
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: isUrlError ? 'INVALID_WEBHOOK_URL' : 'VALIDATION_FAILED',
          message: parsed.error.issues[0]?.message ?? 'Invalid payload',
          details: parsed.error.flatten(),
        },
        { status: 400 },
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

/**
 * Verifies whether a user has permission to configure webhooks in an organization.
 */
export async function hasWebhookPermission(
  db: D1Database,
  orgId: string,
  user: { id: string; role?: string },
): Promise<boolean> {
  const { isUserAdminWithRole } = await import('@/seed/auth/is-user-admin');
  const { isAdmin } = await isUserAdminWithRole({ id: user.id, email: '' });
  if (isAdmin) {
    return true;
  }

  const member = await db
    .prepare(
      `SELECT role FROM organization_members WHERE org_id = ?1 AND user_id = ?2
       UNION
       SELECT role FROM org_members WHERE org_id = ?1 AND user_id = ?2
       LIMIT 1`,
    )
    .bind(orgId, user.id)
    .first<{ role: string }>();

  const userRole = (member?.role as OrgRole) ?? 'viewer';
  return canConfigureWebhooks(userRole);
}
