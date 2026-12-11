/**
 * Click Logger
 *
 * Fire-and-forget D1 insert for affiliate click tracking.
 * Never propagates errors to caller — logs warnings on failure.
 *
 * @module affiliate-shortlink/click-logger
 */

import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { hashIp, getDailySalt } from './ip-hash';

export interface ClickLogParams {
  clickId: string;
  campaignId: string;
  userId: string;
  offerId: string;
  shortCode: string;
  ip: string | null;
  userAgent: string | null;
  referer: string | null;
  country: string | null;
}

/**
 * Log a click event to D1 affiliate_clicks table.
 * Returns a Promise so callers can schedule it via Cloudflare `ctx.waitUntil(...)`
 * or `await` it directly; errors are caught and warned, never thrown.
 */
export async function logClick(params: ClickLogParams): Promise<void> {
  try {
    const salt = getDailySalt();
    const ipHash = params.ip ? await hashIp(params.ip, salt) : null;

    const db = createServerClient();
    const { error } = await db.from('affiliate_clicks').insert({
      click_id: params.clickId,
      campaign_id: params.campaignId,
      user_id: params.userId,
      offer_id: params.offerId,
      short_code: params.shortCode,
      ip_hash: ipHash,
      user_agent: params.userAgent,
      referer: params.referer,
      country: params.country,
    });

    if (error) {
      logger.warn('affiliate_click_insert_failed', {
        clickId: params.clickId,
        shortCode: params.shortCode,
        error: String(error),
      });
    }
  } catch (err) {
    logger.warn('affiliate_click_logger_error', {
      clickId: params.clickId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
