/**
 * Handler: email:campaign
 *
 * Sends a transactional campaign batch via Cloudflare Email Service.
 */

import {
  formatEmailFrom,
  isCloudflareEmailConfigured,
  sendCloudflareEmail,
} from '@/seed/email/cloudflare-email-client';
import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest } from '@/seed/security/circuit-breaker';
import type { MissionHandlerResult, MissionContext } from '@/seed/types/missions';

export async function handle(ctx: MissionContext): Promise<MissionHandlerResult> {
  if (!shouldAllowRequest('email')) {
    return { ok: false, error: 'Circuit breaker open for email' };
  }
  const { params } = ctx;
  const recipients = (params?.recipients as string[]) ?? [];
  const subject = (params?.subject as string) ?? 'Message from Sophia AI Factory';
  const body = (params?.body as string) ?? '';
  const fromName = (params?.from_name as string) ?? 'Sophia AI';
  const fromEmail = params?.from_email as string | undefined;
  const fromHeader = formatEmailFrom(fromName, fromEmail);

  if (!recipients.length) {
    return { ok: false, error: 'params.recipients (array of emails) is required' };
  }

  if (!body) {
    return { ok: false, error: 'params.body is required' };
  }

  const configured = await isCloudflareEmailConfigured();
  if (!configured) {
    return { ok: false, error: 'Cloudflare Email Service is not configured.' };
  }

  const results: Array<{ email: string; status: string; message_id?: string }> = [];
  let successCount = 0;

  for (const to of recipients) {
    try {
      const resp = await sendCloudflareEmail({
        from: fromHeader,
        to: [to],
        subject,
        html: body,
      });

      if (resp.success) {
        results.push({ email: to, status: 'sent', message_id: resp.messageId });
        successCount++;
      } else {
        results.push({ email: to, status: 'failed', message_id: resp.error?.slice(0, 100) });
      }
    } catch (err) {
      logger.error('[email:campaign] send error', err instanceof Error ? err : new Error(String(err)));
      results.push({ email: to, status: 'failed' });
    }
  }

  return {
    ok: successCount > 0,
    data: {
      total: recipients.length,
      sent: successCount,
      failed: recipients.length - successCount,
      results,
      provider: 'cloudflare-email',
    },
  };
}
