/**
 * GDPR Account Data Export — GET + POST /api/account/export
 * Phase 14: Launch Hardening
 * Wave 20 Phase 04: added POST handler + audit trail logging.
 *
 * Returns a JSON document containing all tenant-scoped data rows.
 * Authenticated via Better Auth session. POST logs an audit trail entry.
 *
 * @module app/api/account/export/route
 */

import { type NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';

/** Tables that hold tenant-scoped user data for GDPR export */
export const TENANT_SCOPED_TABLES = [
  'users',
  'sessions',
  'affiliate_links',
  'conversion_events',
  'commission_ledger',
  'payout_batches',
  'publishing_channels',
  'publishing_jobs',
  'publishing_results',
  'video_jobs',
  'audit_log',
] as const;

type TenantScopedTable = (typeof TENANT_SCOPED_TABLES)[number];

/**
 * Explicit column allowlists per table for GDPR export.
 * Excludes credentials, OAuth tokens, session tokens, and password hashes.
 */
const TABLE_EXPORT_COLUMNS: Record<TenantScopedTable, readonly string[]> = {
  users: [
    'id',
    'email',
    'full_name',
    'avatar_url',
    'role',
    'email_verified',
    'last_sign_in_at',
    'created_at',
    'updated_at',
  ],
  sessions: ['id', 'user_id', 'expires_at', 'ip_address', 'user_agent', 'created_at', 'updated_at'],
  affiliate_links: [
    'id',
    'tenant_id',
    'offer_id',
    'user_id',
    'code',
    'campaign_name',
    'sub_id',
    'created_at',
  ],
  conversion_events: [
    'id',
    'tenant_id',
    'link_id',
    'click_id',
    'network_transaction_id',
    'gross_amount_usd',
    'commission_usd',
    'status',
    'attributed_at',
  ],
  commission_ledger: [
    'id',
    'tenant_id',
    'affiliate_id',
    'conversion_event_id',
    'offer_id',
    'gross_cents',
    'commission_pct',
    'commission_cents',
    'withheld_cents',
    'parent_conversion_id',
    'status',
    'payable_at',
    'paid_at',
    'payout_batch_id',
    'clawback_reason',
    'created_at',
    'updated_at',
  ],
  payout_batches: [
    'id',
    'tenant_id',
    'affiliate_id',
    'total_cents',
    'ledger_count',
    'status',
    'payment_method',
    'external_payment_id',
    'network',
    'test_payment_confirmed',
    'created_at',
    'finalized_at',
  ],
  publishing_channels: [
    'id',
    'tenant_id',
    'user_id',
    'provider',
    'external_account_id',
    'display_name',
    'expires_at',
    'status',
    'created_at',
    'updated_at',
  ],
  publishing_jobs: [
    'id',
    'tenant_id',
    'video_id',
    'channel_id',
    'status',
    'caption',
    'hashtags_json',
    'product_link',
    'scheduled_at',
    'started_at',
    'finished_at',
    'retry_count',
    'error',
    'created_at',
    'provider',
  ],
  publishing_results: [
    'id',
    'publishing_job_id',
    'tenant_id',
    'channel_post_id',
    'post_url',
    'metrics_json',
    'published_at',
  ],
  video_jobs: [
    'id',
    'tenant_id',
    'user_id',
    'status',
    'prompt',
    'tier',
    'script_text',
    'audio_r2_key',
    'visual_r2_key',
    'final_r2_key',
    'error',
    'cost_usd',
    'created_at',
    'updated_at',
  ],
  audit_log: ['id', 'tenant_id', 'actor', 'action', 'resource', 'metadata_json', 'ts'],
};

interface ExportRow {
  table: string;
  rows: Record<string, unknown>[];
}

/**
 * Log an export event to the D1 usage_logs table for audit trail.
 */
async function logExportAudit(
  db: D1Database,
  userId: string,
  tenantId: string,
  totalRows: number,
  tableCount: number,
): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO usage_logs (id, org_id, feature, quantity, metadata, created_at)
         VALUES (lower(hex(randomblob(16))), ?, 'account_export', 1, ?, datetime('now'))`,
      )
      .bind(
        tenantId,
        JSON.stringify({
          userId,
          tenantId,
          totalRowsExported: totalRows,
          tablesIncluded: tableCount,
          exportedAt: new Date().toISOString(),
        }),
      )
      .run();
  } catch (err) {
    // Non-fatal — don't block the export if audit log write fails.
    logger.warn('[gdpr-export] audit log write failed', { error: String(err) });
  }
}

async function handleExport(): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const tenantId = (user as Record<string, unknown>).tenantId as string ?? user.id;

  let db: D1Database;
  try {
    const _db = await getD1();
    if (!_db) throw new Error('D1 database binding not available');
    db = _db;
  } catch (err) {
    logger.warn('[gdpr-export] D1 unavailable', { error: String(err) });
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const exportData: ExportRow[] = [];

  for (const table of TENANT_SCOPED_TABLES) {
    try {
      const columns = TABLE_EXPORT_COLUMNS[table];
      const result = await db
        .prepare(`SELECT ${columns.join(', ')} FROM ${table} WHERE tenant_id = ? LIMIT 10000`)
        .bind(tenantId)
        .all<Record<string, unknown>>();
      exportData.push({ table, rows: result.results ?? [] });
    } catch {
      exportData.push({ table, rows: [] });
    }
  }

  const totalRows = exportData.reduce((sum, t) => sum + t.rows.length, 0);

  const payload = {
    exportedAt: new Date().toISOString(),
    tenantId,
    userId: user.id,
    tables: exportData,
  };

  // Log audit trail (non-blocking — fires and forgets on error)
  logExportAudit(db, user.id, tenantId, totalRows, exportData.length);

  return NextResponse.json(payload, {
    headers: {
      'Content-Disposition': `attachment; filename="account-export-${tenantId}.json"`,
    },
  });
}

export async function GET(_request: NextRequest): Promise<NextResponse> {
  return handleExport();
}

export async function POST(_request: NextRequest): Promise<NextResponse> {
  return handleExport();
}
