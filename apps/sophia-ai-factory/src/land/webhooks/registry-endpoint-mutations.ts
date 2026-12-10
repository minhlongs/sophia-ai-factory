/**
 * D1 update and delete mutations for webhook_endpoints table.
 * @module lib/webhooks/registry-endpoint-mutations
 */

import type { WebhookEndpoint, WebhookEvent } from './types';
import type { EndpointRow } from './registry-row-types';
import {
  isMissingColumnError,
  isMissingOrgIdColumnError,
  rowToEndpoint,
} from './registry-endpoint-status';

export async function getById(
  db: D1Database,
  id: string,
  tenantId: string,
): Promise<WebhookEndpoint | null> {
  const cleanTenantId = tenantId.trim();
  if (!cleanTenantId) return null;

  let row: EndpointRow | null;
  try {
    row = await db
      .prepare(`SELECT * FROM webhook_endpoints WHERE id = ?1 AND (tenant_id = ?2 OR org_id = ?2)`)
      .bind(id, cleanTenantId)
      .first<EndpointRow>();
  } catch (err) {
    if (!isMissingOrgIdColumnError(err)) throw err;
    row = await db
      .prepare(`SELECT * FROM webhook_endpoints WHERE id = ?1 AND tenant_id = ?2`)
      .bind(id, cleanTenantId)
      .first<EndpointRow>();
  }
  return row ? rowToEndpoint(row) : null;
}

export interface UpdateEndpointInput {
  active?: boolean;
  events?: WebhookEvent[];
  description?: string;
}

export async function update(
  db: D1Database,
  id: string,
  tenantId: string,
  patch: UpdateEndpointInput,
): Promise<WebhookEndpoint | null> {
  const cleanTenantId = tenantId.trim();
  if (!cleanTenantId) return null;

  const existing = await getById(db, id, cleanTenantId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const active = patch.active !== undefined ? (patch.active ? 1 : 0) : existing.active ? 1 : 0;
  const status = active === 1 ? 'active' : 'disabled';
  const events = JSON.stringify(patch.events ?? existing.events);
  const description = patch.description !== undefined ? patch.description : (existing.description ?? null);

  try {
    await db
      .prepare(
        `UPDATE webhook_endpoints SET active = ?1, status = ?2, events = ?3, description = ?4, updated_at = ?5
         WHERE id = ?6 AND (tenant_id = ?7 OR org_id = ?7)`,
      )
      .bind(active, status, events, description, now, id, cleanTenantId)
      .run();
  } catch (err) {
    if (!isMissingOrgIdColumnError(err) && !isMissingColumnError(err, 'status')) throw err;
    await db
      .prepare(
        `UPDATE webhook_endpoints SET active = ?1, events = ?2, description = ?3, updated_at = ?4
         WHERE id = ?5 AND tenant_id = ?6`,
      )
      .bind(active, events, description, now, id, cleanTenantId)
      .run();
  }

  return getById(db, id, cleanTenantId);
}

export async function remove(
  db: D1Database,
  id: string,
  tenantId: string,
): Promise<boolean> {
  const cleanTenantId = tenantId.trim();
  if (!cleanTenantId) return false;

  let result: { meta?: { changes?: number } };
  try {
    result = await db
      .prepare(`DELETE FROM webhook_endpoints WHERE id = ?1 AND (tenant_id = ?2 OR org_id = ?2)`)
      .bind(id, cleanTenantId)
      .run();
  } catch (err) {
    if (!isMissingOrgIdColumnError(err)) throw err;
    result = await db
      .prepare(`DELETE FROM webhook_endpoints WHERE id = ?1 AND tenant_id = ?2`)
      .bind(id, cleanTenantId)
      .run();
  }
  return (result.meta?.changes ?? 0) > 0;
}
