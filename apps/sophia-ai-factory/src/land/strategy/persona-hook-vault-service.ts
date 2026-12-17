/**
 * Per-Persona Hook Vault D1 Service
 *
 * Manages CRUD and closed-loop ROI synchronization between `roi_records` and
 * `persona_hook_vault` with strict tenant + persona isolation.
 *
 * Layer: land/strategy (Business Workflow — imports seed/ and tree/ ONLY, never forest/)
 * @module land/strategy/persona-hook-vault-service
 */

import type { D1Database } from '@/seed/db/client';
import type { PersonaHookVaultEntry } from '@/seed/types/persona-profile';

export interface UpsertPersonaHookInput {
  readonly id?: string;
  readonly personaId: string;
  readonly campaignId?: string | null;
  readonly hookPattern: string;
  readonly zoomTemplate?: string;
  readonly angleType?: 'winning' | 'contrarian';
  readonly clicks?: number;
  readonly conversions?: number;
  readonly revenueCents?: number;
  readonly costCents?: number;
  readonly status?: 'active' | 'paused' | 'archived';
}

export interface SyncPersonaHooksRoiResult {
  readonly tenantId: string;
  readonly personaId: string;
  readonly hooksEvaluated: number;
  readonly hooksUpdated: number;
  readonly promotedToWinning: number;
  readonly demotedToContrarian: number;
}

interface PersonaHookVaultRow {
  readonly id: string;
  readonly tenant_id: string;
  readonly persona_id: string;
  readonly campaign_id: string | null;
  readonly hook_pattern: string;
  readonly zoom_template: string;
  readonly angle_type: string;
  readonly clicks: number;
  readonly conversions: number;
  readonly revenue_cents: number;
  readonly cost_cents: number;
  readonly status: string;
  readonly created_at: string;
  readonly updated_at: string;
}

interface RoiAggregateRow {
  readonly entity_id: string;
  readonly total_revenue_cents: number | null;
  readonly total_cost_cents: number | null;
  readonly conversion_count?: number | null;
}

interface ClickAggregateRow {
  readonly entity_id: string;
  readonly click_count: number | null;
}

async function loadClicksByCampaignBestEffort(
  db: D1Database,
  tenantId: string,
  chunk: readonly string[],
): Promise<Map<string, number>> {
  const clicks = new Map<string, number>();
  const placeholders = chunk.map(() => '?').join(', ');
  try {
    let res: { results?: ClickAggregateRow[] };
    try {
      res = await db
        .prepare(
          `SELECT COALESCE(tc.source_campaign_id, tl.campaign_id) AS entity_id, COUNT(*) AS click_count
           FROM tracking_clicks tc
           INNER JOIN tracking_links tl ON tl.id = tc.link_id
           WHERE tl.tenant_id = ? AND COALESCE(tc.source_campaign_id, tl.campaign_id) IN (${placeholders})
           GROUP BY COALESCE(tc.source_campaign_id, tl.campaign_id)`,
        )
        .bind(tenantId, ...chunk)
        .all<ClickAggregateRow>();
    } catch {
      res = await db
        .prepare(
          `SELECT tl.campaign_id AS entity_id, COUNT(*) AS click_count
           FROM tracking_clicks tc
           INNER JOIN tracking_links tl ON tl.id = tc.link_id
           WHERE tl.tenant_id = ? AND tl.campaign_id IN (${placeholders})
           GROUP BY tl.campaign_id`,
        )
        .bind(tenantId, ...chunk)
        .all<ClickAggregateRow>();
    }
    for (const row of res.results ?? []) {
      if (typeof row.entity_id === 'string') {
        clicks.set(row.entity_id, Math.max(0, Math.trunc(Number(row.click_count ?? 0))));
      }
    }
  } catch {
    // tracking_clicks table may be absent in isolated unit tests
  }
  return clicks;
}

function assertNonEmpty(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error(`${label} must be a non-empty string`);
  }
  return trimmed;
}

function sanitizeInt(value: number | undefined, fallback = 0): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.trunc(value);
}

function mapRowToEntry(row: PersonaHookVaultRow): PersonaHookVaultEntry {
  const angleType: 'winning' | 'contrarian' =
    row.angle_type === 'contrarian' ? 'contrarian' : 'winning';
  const status: 'active' | 'paused' | 'archived' =
    row.status === 'paused' || row.status === 'archived' ? row.status : 'active';

  return {
    id: row.id,
    tenantId: row.tenant_id,
    personaId: row.persona_id,
    campaignId: row.campaign_id ?? null,
    hookPattern: row.hook_pattern,
    zoomTemplate: row.zoom_template,
    angleType,
    clicks: Number(row.clicks ?? 0),
    conversions: Number(row.conversions ?? 0),
    revenueCents: Number(row.revenue_cents ?? 0),
    costCents: Number(row.cost_cents ?? 0),
    status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function upsertPersonaHook(
  db: D1Database,
  tenantId: string,
  input: UpsertPersonaHookInput,
): Promise<PersonaHookVaultEntry> {
  const cleanTenantId = assertNonEmpty(tenantId, 'tenantId');
  const cleanPersonaId = assertNonEmpty(input.personaId, 'personaId');
  const cleanHookPattern = assertNonEmpty(input.hookPattern, 'hookPattern');
  const id = input.id?.trim() || crypto.randomUUID();
  const campaignId = input.campaignId?.trim() || null;
  const zoomTemplate = input.zoomTemplate?.trim() || 'cursor_spring_1.6x';
  const angleType: 'winning' | 'contrarian' =
    input.angleType === 'contrarian' ? 'contrarian' : 'winning';
  const status: 'active' | 'paused' | 'archived' =
    input.status === 'paused' || input.status === 'archived' ? input.status : 'active';
  const clicks = Math.max(0, sanitizeInt(input.clicks, 0));
  const conversions = Math.max(0, sanitizeInt(input.conversions, 0));
  const revenueCents = sanitizeInt(input.revenueCents, 0);
  const costCents = Math.max(0, sanitizeInt(input.costCents, 0));
  const nowIso = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO persona_hook_vault (
         id, tenant_id, persona_id, campaign_id, hook_pattern, zoom_template,
         angle_type, clicks, conversions, revenue_cents, cost_cents, status,
         created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         persona_id = excluded.persona_id,
         campaign_id = excluded.campaign_id,
         hook_pattern = excluded.hook_pattern,
         zoom_template = excluded.zoom_template,
         angle_type = excluded.angle_type,
         clicks = excluded.clicks,
         conversions = excluded.conversions,
         revenue_cents = excluded.revenue_cents,
         cost_cents = excluded.cost_cents,
         status = excluded.status,
         updated_at = excluded.updated_at
       WHERE persona_hook_vault.tenant_id = excluded.tenant_id`,
    )
    .bind(
      id,
      cleanTenantId,
      cleanPersonaId,
      campaignId,
      cleanHookPattern,
      zoomTemplate,
      angleType,
      clicks,
      conversions,
      revenueCents,
      costCents,
      status,
      nowIso,
      nowIso,
    )
    .run();

  const saved = await db
    .prepare(
      `SELECT id, tenant_id, persona_id, campaign_id, hook_pattern, zoom_template,
              angle_type, clicks, conversions, revenue_cents, cost_cents, status,
              created_at, updated_at
       FROM persona_hook_vault
       WHERE id = ? AND tenant_id = ?`,
    )
    .bind(id, cleanTenantId)
    .first<PersonaHookVaultRow>();

  if (!saved) {
    throw new Error(
      `Failed to upsert persona hook "${id}" for tenant "${cleanTenantId}" (possible cross-tenant id conflict)`,
    );
  }

  return mapRowToEntry(saved);
}

export async function listActivePersonaHooks(
  db: D1Database,
  tenantId: string,
  personaId: string,
): Promise<PersonaHookVaultEntry[]> {
  const cleanTenantId = assertNonEmpty(tenantId, 'tenantId');
  const cleanPersonaId = assertNonEmpty(personaId, 'personaId');

  const res = await db
    .prepare(
      `SELECT id, tenant_id, persona_id, campaign_id, hook_pattern, zoom_template,
              angle_type, clicks, conversions, revenue_cents, cost_cents, status,
              created_at, updated_at
       FROM persona_hook_vault
       WHERE tenant_id = ? AND persona_id = ? AND status = 'active'
       ORDER BY (revenue_cents - cost_cents) DESC, clicks DESC, created_at ASC`,
    )
    .bind(cleanTenantId, cleanPersonaId)
    .all<PersonaHookVaultRow>();

  return (res.results ?? []).map(mapRowToEntry);
}

interface CampaignHookMetrics {
  readonly revenueCents: number;
  readonly costCents: number;
  readonly conversions: number;
  readonly clicks: number;
  readonly hasRoiRows: boolean;
}

async function loadCampaignMetricsMap(
  db: D1Database,
  tenantId: string,
  campaignIds: readonly string[],
): Promise<Map<string, CampaignHookMetrics>> {
  const metrics = new Map<string, CampaignHookMetrics>();
  const D1_BIND_CHUNK_SIZE = 50;

  for (let i = 0; i < campaignIds.length; i += D1_BIND_CHUNK_SIZE) {
    const chunk = campaignIds.slice(i, i + D1_BIND_CHUNK_SIZE);
    const placeholders = chunk.map(() => '?').join(', ');
    const [roiRes, clicksMap] = await Promise.all([
      db
        .prepare(
          `SELECT
             entity_id,
             COALESCE(SUM(revenue_cents), 0) AS total_revenue_cents,
             COALESCE(SUM(cost_cents), 0) AS total_cost_cents,
             COALESCE(SUM(CASE WHEN revenue_cents > 0 AND id NOT LIKE 'roi_renew_%' THEN 1 ELSE 0 END), 0) AS conversion_count
           FROM roi_records
           WHERE workspace_id = ? AND entity_type = 'campaign' AND entity_id IN (${placeholders})
           GROUP BY entity_id`,
        )
        .bind(tenantId, ...chunk)
        .all<RoiAggregateRow>(),
      loadClicksByCampaignBestEffort(db, tenantId, chunk),
    ]);

    for (const row of roiRes.results ?? []) {
      metrics.set(row.entity_id, {
        revenueCents: Math.trunc(Number(row.total_revenue_cents ?? 0)),
        costCents: Math.trunc(Number(row.total_cost_cents ?? 0)),
        conversions: Math.max(0, Math.trunc(Number(row.conversion_count ?? 0))),
        clicks: clicksMap.get(row.entity_id) ?? 0,
        hasRoiRows: true,
      });
    }
    for (const [entityId, clickCount] of clicksMap.entries()) {
      if (!metrics.has(entityId) && clickCount > 0) {
        metrics.set(entityId, {
          revenueCents: 0,
          costCents: 0,
          conversions: 0,
          clicks: clickCount,
          hasRoiRows: false,
        });
      }
    }
  }

  return metrics;
}

interface SingleHookSyncOutcome {
  readonly updated: boolean;
  readonly promoted: boolean;
  readonly demoted: boolean;
}

async function syncSinglePersonaHookRow(
  db: D1Database,
  tenantId: string,
  personaId: string,
  hook: PersonaHookVaultEntry,
  agg: CampaignHookMetrics,
  nowIso: string,
): Promise<SingleHookSyncOutcome> {
  const nextClicks = Math.max(hook.clicks, agg.clicks);
  if (!agg.hasRoiRows) {
    if (nextClicks === hook.clicks) {
      return { updated: false, promoted: false, demoted: false };
    }
    await db
      .prepare(
        `UPDATE persona_hook_vault
         SET clicks = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ? AND persona_id = ?`,
      )
      .bind(nextClicks, nowIso, hook.id, tenantId, personaId)
      .run();
    return { updated: true, promoted: false, demoted: false };
  }

  const nextConversions = Math.max(hook.conversions, agg.conversions);
  const nextAngleType: 'winning' | 'contrarian' =
    agg.revenueCents - agg.costCents > 0 ? 'winning' : 'contrarian';
  const unchanged =
    nextClicks === hook.clicks &&
    nextConversions === hook.conversions &&
    agg.revenueCents === hook.revenueCents &&
    agg.costCents === hook.costCents &&
    nextAngleType === hook.angleType;
  if (unchanged) {
    return { updated: false, promoted: false, demoted: false };
  }

  await db
    .prepare(
      `UPDATE persona_hook_vault
       SET clicks = ?, conversions = ?, revenue_cents = ?, cost_cents = ?, angle_type = ?, updated_at = ?
       WHERE id = ? AND tenant_id = ? AND persona_id = ?`,
    )
    .bind(
      nextClicks,
      nextConversions,
      agg.revenueCents,
      agg.costCents,
      nextAngleType,
      nowIso,
      hook.id,
      tenantId,
      personaId,
    )
    .run();

  return {
    updated: true,
    promoted: hook.angleType !== 'winning' && nextAngleType === 'winning',
    demoted: hook.angleType !== 'contrarian' && nextAngleType === 'contrarian',
  };
}

export async function syncPersonaHooksFromRoi(
  db: D1Database,
  tenantId: string,
  personaId: string,
): Promise<SyncPersonaHooksRoiResult> {
  const cleanTenantId = assertNonEmpty(tenantId, 'tenantId');
  const cleanPersonaId = assertNonEmpty(personaId, 'personaId');

  const activeHooks = await listActivePersonaHooks(db, cleanTenantId, cleanPersonaId);
  const campaignHooks = activeHooks.filter(
    (hook): hook is PersonaHookVaultEntry & { campaignId: string } =>
      typeof hook.campaignId === 'string' && hook.campaignId.length > 0,
  );

  if (campaignHooks.length === 0) {
    return {
      tenantId: cleanTenantId,
      personaId: cleanPersonaId,
      hooksEvaluated: 0,
      hooksUpdated: 0,
      promotedToWinning: 0,
      demotedToContrarian: 0,
    };
  }

  const campaignIds = [...new Set(campaignHooks.map((hook) => hook.campaignId))];
  const roiByEntity = await loadCampaignMetricsMap(db, cleanTenantId, campaignIds);

  const nowIso = new Date().toISOString();
  let hooksUpdated = 0;
  let promotedToWinning = 0;
  let demotedToContrarian = 0;

  for (const hook of campaignHooks) {
    const agg = roiByEntity.get(hook.campaignId);
    if (!agg) continue;
    const outcome = await syncSinglePersonaHookRow(
      db,
      cleanTenantId,
      cleanPersonaId,
      hook,
      agg,
      nowIso,
    );
    if (outcome.updated) hooksUpdated++;
    if (outcome.promoted) promotedToWinning++;
    if (outcome.demoted) demotedToContrarian++;
  }

  return {
    tenantId: cleanTenantId,
    personaId: cleanPersonaId,
    hooksEvaluated: campaignHooks.length,
    hooksUpdated,
    promotedToWinning,
    demotedToContrarian,
  };
}
