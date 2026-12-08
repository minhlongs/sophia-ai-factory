/**
 * Handler: email:test
 *
 * Sends a single test email to the user's account email via Cloudflare Email Service.
 */

import { isCloudflareEmailConfigured, sendCloudflareEmail } from '@/seed/email/cloudflare-email-client';
import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, FailureKind } from '@/seed/types/failure-kind';
import type { MissionHandlerResult, MissionContext } from '@/seed/types/missions';

const EMAIL_TEST_SERVICE = 'cloudflare-email-test';

interface UserRow {
  email: string;
}

export async function handle(ctx: MissionContext): Promise<MissionHandlerResult> {
  const { userId, params } = ctx;
  const toOverride = params?.to as string | undefined;

  const db = createServerClient();
  let toEmail = toOverride;

  if (!toEmail) {
    const { data: user } = await db
      .from('user')
      .select('email')
      .eq('id', userId)
      .single() as { data: UserRow | null; error: unknown };
    toEmail = user?.email;
  }

  if (!toEmail) {
    return { ok: false, error: 'Could not determine recipient email' };
  }

  const configured = await isCloudflareEmailConfigured();
  if (!configured) {
    return { ok: false, error: 'Cloudflare Email Service is not configured' };
  }

  if (!shouldAllowRequest(EMAIL_TEST_SERVICE)) {
    return { ok: false, error: 'Email service temporarily unavailable (circuit open)' };
  }

  try {
    const resp = await sendCloudflareEmail({
      from: 'Sophia AI <noreply@sophia-ai-factory.agencyos-openclaw.workers.dev>',
      to: [toEmail],
      subject: 'Sophia AI — Test Email',
      html: '<h1>Test email</h1><p>Your Sophia AI Cloudflare Email integration is working correctly.</p>',
      text: 'Test email — Your Sophia AI Cloudflare Email integration is working correctly.',
    });

    if (resp.success) {
      recordSuccess(EMAIL_TEST_SERVICE);
      return {
        ok: true,
        data: { to: toEmail, message_id: resp.messageId, status: 'delivered', provider: resp.provider },
      };
    }

    recordFailure(EMAIL_TEST_SERVICE, FailureKind.SERVER_ERROR);
    return { ok: false, error: `Cloudflare Email error: ${(resp.error ?? 'Unknown error').slice(0, 200)}` };
  } catch (err) {
    recordFailure(EMAIL_TEST_SERVICE, classifyError(err));
    logger.error('[email:test] error', err instanceof Error ? err : new Error(String(err)));
    return { ok: false, error: err instanceof Error ? err.message : 'Send failed' };
  }
}
