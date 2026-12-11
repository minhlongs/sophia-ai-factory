/**
 * Hash Chain Verification Runner (Pure Edge TypeScript)
 *
 * Verifies SOC 2 CC7.2 audit log hash chain continuity directly against D1
 * without shelling out to `node` or reading the local filesystem.
 *
 * @module app/api/cron/hash-chain-verification/verify-hash-chain-runner
 */

import { NextResponse } from 'next/server';
import { logger } from '@/seed/utils/logger-utility';
import { recordCronRun } from '@/land/cron/run-tracker';
import {
  type CronRunContext,
  finishCronCheckIn,
  failCronCheckIn,
} from '@/seed/observability/cron-check-in';
import { verifyHashChain } from '@/tree/audit/crypto-hash-chain';

export const CRON_NAME = 'hash-chain-verification';
/** Idempotency window: skip if ran within last 24 hours */
export const IDEMPOTENCY_WINDOW_MS = 24 * 60 * 60 * 1000;
/** Default lookback window: 30 days */
const LOOKBACK_WINDOW_SEC = 30 * 24 * 60 * 60;

interface AuditLogRow extends Record<string, unknown> {
  id: string;
  action: string;
  license_nonce: string | null;
  user_id: string | null;
  ip_address: string | null;
  created_at: number;
  content_hash: string | null;
  previous_log_hash: string | null;
  hash_chain_valid: number | null;
}

async function sendSlackAlertIfConfigured(
  message: string,
  context: Record<string, string | number>,
): Promise<void> {
  const webhookUrl = process.env.SLACK_OPS_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `*[HIGH]* ${message}`,
        attachments: [
          {
            color: 'danger',
            fields: Object.entries(context).map(([title, value]) => ({
              title,
              value: String(value),
              short: true,
            })),
          },
        ],
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    logger.warn('[hash-chain-verification] Slack alert failed', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function runHashChainVerification(
  db: D1Database | undefined,
  cronCtx: CronRunContext,
  startedAt: number,
): Promise<NextResponse> {
  logger.info('[hash-chain-verification] Starting daily edge verification');

  if (!db) {
    const durationMs = Date.now() - startedAt;
    const errorMsg = 'D1 database binding unavailable';
    logger.error('[hash-chain-verification] D1 binding missing', { durationMs });
    failCronCheckIn(cronCtx, CRON_NAME, new Error(errorMsg));
    return NextResponse.json(
      {
        status: 'error',
        valid: false,
        message: 'Hash chain verification failed: D1 binding unavailable',
        timestamp: new Date().toISOString(),
        durationMs,
      },
      { status: 500 },
    );
  }

  const sinceTimestamp = Math.floor(Date.now() / 1000) - LOOKBACK_WINDOW_SEC;
  const anchorRow = await db
    .prepare(
      `SELECT content_hash
       FROM raas_audit_logs
       WHERE created_at < ?1
       ORDER BY created_at DESC, id DESC
       LIMIT 1`,
    )
    .bind(sinceTimestamp)
    .first<{ content_hash: string | null }>();
  const initialPreviousHash = anchorRow?.content_hash ?? null;

  const queryResult = await db
    .prepare(
      `SELECT id, action, license_nonce, user_id, ip_address, created_at,
              content_hash, previous_log_hash, hash_chain_valid
       FROM raas_audit_logs
       WHERE created_at >= ?1
       ORDER BY created_at ASC, id ASC`,
    )
    .bind(sinceTimestamp)
    .all<AuditLogRow>();

  const logs = queryResult.results ?? [];
  const durationMs = Date.now() - startedAt;

  // Check for previously flagged invalid rows as well as hash continuity
  const flaggedIndex = logs.findIndex((row) => row.hash_chain_valid === 0);
  const chainResult =
    flaggedIndex !== -1
      ? {
          valid: false,
          firstInvalidIndex: flaggedIndex,
          reason: `hash_chain_valid=0 at index ${flaggedIndex} (previously flagged invalid)`,
        }
      : verifyHashChain(logs, initialPreviousHash);

  const status = chainResult.valid ? 'success' : 'failure';
  const errorMsg = chainResult.valid ? undefined : chainResult.reason?.slice(0, 1000);

  await recordCronRun(db, CRON_NAME, status, errorMsg).catch((err) => {
    logger.error('[hash-chain-verification] Failed to record cron run', { error: err });
  });

  if (chainResult.valid) {
    logger.info('[hash-chain-verification] Chain valid', {
      durationMs,
      totalLogs: logs.length,
    });
    finishCronCheckIn(cronCtx, CRON_NAME);
    return NextResponse.json({
      status: 'success',
      valid: true,
      totalLogs: logs.length,
      message: 'Hash chain verification passed',
      timestamp: new Date().toISOString(),
      durationMs,
    });
  }

  const reason = chainResult.reason ?? 'Hash chain integrity mismatch';
  logger.error('[hash-chain-verification] Chain broken — SOC 2 CC7.2 COMPROMISE', {
    durationMs,
    totalLogs: logs.length,
    firstInvalidIndex: chainResult.firstInvalidIndex,
    reason,
  });

  await sendSlackAlertIfConfigured(
    'Hash chain integrity check FAILED — SOC 2 CC7.2 potential compromise',
    {
      'First Invalid Index': chainResult.firstInvalidIndex ?? -1,
      Reason: reason,
      'Total Logs': logs.length,
      Timestamp: new Date().toISOString(),
    },
  );

  failCronCheckIn(cronCtx, CRON_NAME, new Error('Hash chain integrity check failed'));
  return NextResponse.json(
    {
      status: 'failure',
      valid: false,
      totalLogs: logs.length,
      firstInvalidIndex: chainResult.firstInvalidIndex,
      reason,
      message: 'Hash chain integrity check FAILED — IMMEDIATE INVESTIGATION REQUIRED',
      timestamp: new Date().toISOString(),
      durationMs,
    },
    { status: 500 },
  );
}
