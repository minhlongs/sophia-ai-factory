/**
 * Welcome email outbox — durable enqueue + flush with exponential backoff retry.
 * Uses D1 table welcome_email_outbox (migration 0073).
 */

import { logger } from '@/seed/utils/logger-utility';
import { sendEmail } from './sender';
import { renderEmail, type TemplateKey, type TemplateDataMap } from './render-email';
import { SENDER_FROM } from './templates/shared-layout';
import { handleOutboxFailure, type OutboxRow } from './outbox-failure-handler';

const BATCH_SIZE = 20;
export const STALE_OUTBOX_AGE_SEC = 48 * 3600; // 48 hours — prevent historic backlog blasts

export interface EnqueueEmailInput {
  paymentId: string;
  toEmail: string;
  template: TemplateKey;
  payload: Record<string, unknown>;
}

/** Insert one row into the outbox. Idempotent on payment_id (UNIQUE). */
export async function enqueueWelcomeEmail(db: D1Database, input: EnqueueEmailInput): Promise<void> {
  const id = crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);
  try {
    await db
      .prepare(
        `INSERT OR IGNORE INTO welcome_email_outbox
         (id, payment_id, to_email, template, payload, status, attempts, next_retry_at, created_at)
         VALUES (?1,?2,?3,?4,?5,'pending',0,?6,?7)`,
      )
      .bind(id, input.paymentId, input.toEmail, input.template, JSON.stringify(input.payload), now, now)
      .run();
    logger.info('[EmailOutbox] Enqueued', { paymentId: input.paymentId, template: input.template });
  } catch (err) {
    logger.error('[EmailOutbox] Enqueue failed', err instanceof Error ? err : new Error(String(err)));
  }
}

async function recordOutboxRowFailure(
  db: D1Database,
  row: OutboxRow,
  msg: string,
  now: number,
): Promise<void> {
  try {
    await handleOutboxFailure(db, row, msg, now);
  } catch (handleErr) {
    // handleOutboxFailure itself failed — force-release the lock so the row
    // is not permanently stuck in 'processing' state.
    logger.error('[EmailOutbox] handleFailure threw, force-releasing lock', {
      id: row.id,
      cause: handleErr instanceof Error ? handleErr.message : String(handleErr),
    });
    await db
      .prepare(`UPDATE welcome_email_outbox SET status='pending', locked_at=NULL, attempts=?1, last_error=?2, next_retry_at=?3 WHERE id=?4`)
      .bind(row.attempts + 1, msg.slice(0, 500), now + 120, row.id)
      .run();
  }
}

function buildRfc8058UnsubscribeHeaders(
  payload: unknown,
): Record<string, string> | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const rawUrl = (payload as Record<string, unknown>).unsubscribeUrl;
  if (typeof rawUrl !== 'string' || !rawUrl.trim() || /[\r\n]/.test(rawUrl)) {
    return undefined;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return undefined;
    }
    const safeUrl = parsed.toString();
    return {
      'List-Unsubscribe': `<${safeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    };
  } catch {
    return undefined;
  }
}

async function processOutboxRow(db: D1Database, row: OutboxRow, now: number): Promise<boolean> {
  try {
    const templateKey = row.template as TemplateKey;
    const data = JSON.parse(row.payload) as TemplateDataMap[typeof templateKey];
    const { html, text, subject } = renderEmail(templateKey, data);
    const headers = buildRfc8058UnsubscribeHeaders(data);

    const emailResult = await sendEmail({
      to: row.to_email,
      from: SENDER_FROM,
      subject,
      html,
      text,
      ...(headers ? { headers } : {}),
    });

    if (emailResult.success) {
      await db
        .prepare(`UPDATE welcome_email_outbox SET status='sent', locked_at=NULL, sent_at=?1, last_error=NULL WHERE id=?2`)
        .bind(now, row.id)
        .run();
      logger.info('[EmailOutbox] Sent', { id: row.id, to: row.to_email });
      return true;
    }

    await handleOutboxFailure(db, row, emailResult.error ?? 'Unknown', now);
    return false;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await recordOutboxRowFailure(db, row, msg, now);
    return false;
  }
}

/** Process up to BATCH_SIZE pending rows; return {sent, failed, skipped} summary. */
export async function flushOutbox(db: D1Database): Promise<{ sent: number; failed: number; skipped: number }> {
  const now = Math.floor(Date.now() / 1000);
  const lockExpirySec = 5 * 60; // 5 minutes — stale lock threshold
  const staleCutoff = now - STALE_OUTBOX_AGE_SEC;

  // Read-before-write probe: skip both UPDATE statements (0 D1 row writes) when idle.
  const staleLockCutoff = now - lockExpirySec;
  const probeStmt = db
    .prepare(
      `SELECT 1 AS has_work FROM welcome_email_outbox
       WHERE (status = 'pending' AND (next_retry_at <= ?1 OR (created_at > 0 AND created_at < ?2)))
          OR (status = 'processing' AND locked_at < ?3)
       LIMIT 1`,
    )
    .bind(now, staleCutoff, staleLockCutoff);
  if (typeof probeStmt.first === 'function') {
    const hasWork = await probeStmt.first<{ has_work: number }>();
    if (hasWork === null) {
      return { sent: 0, failed: 0, skipped: 0 };
    }
  }

  // Expire historic pending rows (>48h old) before claiming active rows so
  // enabling or resuming the outbox flush never blasts stale backlog emails.
  await db
    .prepare(
      `UPDATE welcome_email_outbox
       SET status = 'failed', locked_at = NULL, last_error = 'EXPIRED_STALE_OUTBOX_ROW'
       WHERE status = 'pending'
         AND created_at > 0
         AND created_at < ?1`,
    )
    .bind(staleCutoff)
    .run();

  // Claim pending rows and reclaim stale processing locks atomically before reading —
  // prevents concurrent cron runs from grabbing the same rows and sending duplicate emails.
  await db
    .prepare(
      `UPDATE welcome_email_outbox
       SET status = 'processing', locked_at = ?1
       WHERE (status = 'pending'
              AND next_retry_at <= ?1
              AND (locked_at IS NULL OR locked_at < ?2))
          OR (status = 'processing' AND locked_at < ?2)
       LIMIT ?3`,
    )
    .bind(now, staleLockCutoff, BATCH_SIZE)
    .run();

  // Only fetch the rows WE just locked (locked_at == now and status == 'processing')
  const result = await db
    .prepare(
      `SELECT id, to_email, template, payload, attempts
       FROM welcome_email_outbox
       WHERE status = 'processing' AND locked_at = ?1
       ORDER BY next_retry_at ASC
       LIMIT ?2`,
    )
    .bind(now, BATCH_SIZE)
    .all<OutboxRow>();

  const rows = result.results ?? [];
  let sent = 0;
  let failed = 0;

  for (const row of rows) {
    const didSend = await processOutboxRow(db, row, now);
    if (didSend) {
      sent++;
    } else {
      failed++;
    }
  }

  const skipped = BATCH_SIZE - rows.length;
  logger.info('[EmailOutbox] Flush complete', { sent, failed, rows: rows.length });
  return { sent, failed, skipped };
}
