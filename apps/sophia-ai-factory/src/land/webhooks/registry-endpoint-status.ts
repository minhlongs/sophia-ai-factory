/**
 * Delivery status tracking and event subscription query helpers for land webhook endpoints.
 * @module land/webhooks/registry-endpoint-status
 */

import type { WebhookEndpoint, WebhookEvent } from './types';
import type { EndpointRow } from './registry-row-types';

export const MAX_ENDPOINTS_PER_TENANT = 50;

export function isMissingColumnError(err: unknown, column: 'org_id' | 'status'): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return new RegExp(`no (?:such )?column(?: named)?:?\\s*${column}`, 'i').test(msg);
}

export function isMissingOrgIdColumnError(err: unknown): boolean {
  return isMissingColumnError(err, 'org_id');
}

export function isForeignKeyConstraintError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /FOREIGN KEY constraint failed/i.test(msg);
}

export function rowToEndpoint(row: EndpointRow, includeSecret = false): WebhookEndpoint {
  const isActive =
    (row.active === undefined || row.active === null || row.active === 1) &&
    row.status !== 'disabled';
  const ep: WebhookEndpoint = {
    id: row.id,
    tenantId: row.tenant_id || row.org_id || '',
    url: row.url,
    events: JSON.parse(row.events) as WebhookEvent[],
    active: isActive,
    description: row.description ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastSuccessAt: row.last_success_at ?? undefined,
    lastFailureAt: row.last_failure_at ?? undefined,
    failureCount: row.failure_count ?? 0,
  };
  if (includeSecret) ep.secret = row.secret;
  return ep;
}

/** Generate a 32-byte hex secret using Web Crypto */
export function generateWebhookSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function markSuccess(db: D1Database, endpointId: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE webhook_endpoints SET last_success_at = ?1, failure_count = 0, updated_at = ?1
       WHERE id = ?2`,
    )
    .bind(now, endpointId)
    .run();
}

export async function markFailure(db: D1Database, endpointId: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE webhook_endpoints
       SET last_failure_at = ?1, failure_count = failure_count + 1, updated_at = ?1
       WHERE id = ?2`,
    )
    .bind(now, endpointId)
    .run();
}

/** Load active endpoints subscribed to a specific event for a tenant. */
export async function getActiveEndpointsForEvent(
  db: D1Database,
  tenantId: string,
  event: WebhookEvent,
): Promise<(WebhookEndpoint & { secret: string })[]> {
  const cleanTenantId = tenantId.trim();
  if (!cleanTenantId) return [];

  let result: { results?: EndpointRow[] };
  try {
    result = await db
      .prepare(`SELECT * FROM webhook_endpoints WHERE (tenant_id = ?1 OR org_id = ?1) AND active = 1`)
      .bind(cleanTenantId)
      .all<EndpointRow>();
  } catch (err) {
    if (!isMissingOrgIdColumnError(err)) throw err;
    result = await db
      .prepare(`SELECT * FROM webhook_endpoints WHERE tenant_id = ?1 AND active = 1`)
      .bind(cleanTenantId)
      .all<EndpointRow>();
  }

  return (result.results ?? [])
    .filter((row) => row.status !== 'disabled')
    .filter((row) => {
      try {
        return (JSON.parse(row.events) as string[]).includes(event);
      } catch {
        return false;
      }
    })
    .map((r) => rowToEndpoint(r, true) as WebhookEndpoint & { secret: string });
}
