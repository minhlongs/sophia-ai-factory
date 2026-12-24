/**
 * Best-effort attribution sync from click & S2S conversion events into `persona_hook_vault`.
 *
 * Uses raw `db.prepare(...)` only (never `db.from(...)`) and fails open so click
 * redirects and S2S postback recording are never blocked when D1 mocks or tables
 * are unavailable.
 *
 * Layer: land/tracking
 */

interface RawD1PreparedStatement {
  bind(...values: unknown[]): {
    first<T = Record<string, unknown>>(): Promise<T | null>;
    run(): Promise<unknown>;
  };
}

interface RawD1Capable {
  prepare?: (sql: string) => RawD1PreparedStatement;
}

export interface SyncClickHookVaultParams {
  readonly tenantId: string;
  readonly linkId: string;
  readonly sourceCampaignId: string | null;
  readonly nowIso: string;
}

export interface SyncConversionHookVaultParams {
  readonly linkId: string;
  readonly amountUsd: number | undefined;
  readonly nowIso: string;
}

function hasRawPrepare(db: unknown): db is { prepare: (sql: string) => RawD1PreparedStatement } {
  return Boolean(db && typeof (db as RawD1Capable).prepare === 'function');
}

export async function syncClickToPersonaHookVaultBestEffort(
  db: unknown,
  params: SyncClickHookVaultParams,
): Promise<void> {
  if (!hasRawPrepare(db)) return;
  const tenantId = params.tenantId.trim();
  if (!tenantId) return;

  try {
    let effectiveCampaignId = params.sourceCampaignId?.trim() || null;

    if (!effectiveCampaignId) {
      const linkRow = await db
        .prepare('SELECT campaign_id FROM tracking_links WHERE id = ? AND tenant_id = ? LIMIT 1')
        .bind(params.linkId, tenantId)
        .first<{ campaign_id?: string | null }>();
      const candidate = typeof linkRow?.campaign_id === 'string' ? linkRow.campaign_id.trim() : '';
      effectiveCampaignId = candidate || null;
    }

    if (!effectiveCampaignId) return;

    await db
      .prepare(
        `UPDATE persona_hook_vault
         SET clicks = COALESCE(clicks, 0) + 1, updated_at = ?
         WHERE tenant_id = ? AND campaign_id = ? AND status = 'active'`,
      )
      .bind(params.nowIso, tenantId, effectiveCampaignId)
      .run();
  } catch {
    // Fail-open: never block click redirect on hook-vault telemetry sync.
  }
}

export async function syncConversionToPersonaHookVaultBestEffort(
  db: unknown,
  params: SyncConversionHookVaultParams,
): Promise<void> {
  if (!hasRawPrepare(db)) return;

  try {
    const linkRow = await db
      .prepare('SELECT tenant_id, campaign_id FROM tracking_links WHERE id = ? LIMIT 1')
      .bind(params.linkId)
      .first<{ tenant_id?: string | null; campaign_id?: string | null }>();

    const tenantId = typeof linkRow?.tenant_id === 'string' ? linkRow.tenant_id.trim() : '';
    const campaignId = typeof linkRow?.campaign_id === 'string' ? linkRow.campaign_id.trim() : '';
    if (!tenantId || !campaignId) return;

    const revenueCentsDelta =
      typeof params.amountUsd === 'number' &&
      Number.isFinite(params.amountUsd) &&
      params.amountUsd > 0
        ? Math.round(params.amountUsd * 100)
        : 0;

    await db
      .prepare(
        `UPDATE persona_hook_vault
         SET conversions = COALESCE(conversions, 0) + 1,
             revenue_cents = COALESCE(revenue_cents, 0) + ?,
             updated_at = ?
         WHERE tenant_id = ? AND campaign_id = ? AND status = 'active'`,
      )
      .bind(revenueCentsDelta, params.nowIso, tenantId, campaignId)
      .run();
  } catch {
    // Fail-open: never fail S2S postback recording if persona_hook_vault is absent.
  }
}
