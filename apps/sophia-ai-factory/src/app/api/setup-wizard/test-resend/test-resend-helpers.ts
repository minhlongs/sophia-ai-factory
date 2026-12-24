import { NextResponse } from 'next/server';
import { z } from 'zod';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, FailureKind } from '@/seed/types/failure-kind';
import {
  isCloudflareEmailConfigured,
  sendCloudflareEmail,
} from '@/seed/email/cloudflare-email-client';

export const RESEND_TEST_WIZARD_SERVICE = 'resend-test-wizard';

/**
 * Backward-compatible schema for /api/setup-wizard/test-resend.
 * Cloudflare Email Service uses the native Workers `EMAIL` binding (no Resend API key required).
 */
export const testResendSchema = z.object({
  api_key: z.string().optional(),
});

export async function sendResendTestEmail(
  _apiKey: string | undefined,
  toEmail: string,
  keyRef?: string,
): Promise<NextResponse> {
  if (!shouldAllowRequest(RESEND_TEST_WIZARD_SERVICE, keyRef)) {
    return NextResponse.json({
      ok: false,
      valid: false,
      message: 'Service temporarily unavailable (circuit open)',
      message_vi: 'Dịch vụ tạm thời không khả dụng',
    }, { status: 503 });
  }

  const configured = await isCloudflareEmailConfigured();
  if (!configured) {
    // Domain / binding not configured is a validation/setup state, not a transient outage.
    return NextResponse.json({
      ok: false,
      valid: false,
      provider: 'cloudflare-email',
      message: 'Cloudflare Email Service binding (EMAIL) is not configured. Run `npx wrangler email sending enable <domain>`.',
      message_vi: 'Cloudflare Email Service (EMAIL binding) chưa được cấu hình. Chạy `npx wrangler email sending enable <domain>`.',
    }, { status: 422 });
  }

  try {
    const res = await sendCloudflareEmail({
      from: 'Sophia AI <noreply@mekongmind.com>',
      to: [toEmail],
      subject: 'Sophia AI — Cloudflare Email Service test',
      html: '<p>Your Cloudflare Email Service binding is working correctly. / Dịch vụ email Cloudflare của bạn hoạt động đúng.</p>',
      text: 'Your Cloudflare Email Service binding is working correctly. / Dịch vụ email Cloudflare của bạn hoạt động đúng.',
    });

    if (res.success) {
      recordSuccess(RESEND_TEST_WIZARD_SERVICE, keyRef);
      return NextResponse.json({
        ok: true,
        valid: true,
        provider: 'cloudflare-email',
        messageId: res.messageId,
        message: `Test email sent to ${toEmail} via Cloudflare Email Service`,
        message_vi: `Email kiểm tra đã gửi đến ${toEmail} qua Cloudflare Email Service`,
      });
    }

    const errMsg = res.error ?? 'Unknown Cloudflare Email error';
    const isConfigOrAuthError = /E_SENDER_NOT_VERIFIED|E_VALIDATION_ERROR|401|403/i.test(errMsg);
    if (!isConfigOrAuthError) {
      recordFailure(RESEND_TEST_WIZARD_SERVICE, FailureKind.SERVER_ERROR, keyRef);
    }

    return NextResponse.json(
      {
        ok: false,
        valid: false,
        provider: 'cloudflare-email',
        message: `Cloudflare Email error: ${errMsg.slice(0, 150)}`,
        message_vi: `Lỗi Cloudflare Email: ${errMsg.slice(0, 150)}`,
      },
      { status: 422 },
    );
  } catch (err) {
    recordFailure(RESEND_TEST_WIZARD_SERVICE, classifyError(err), keyRef);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({
      ok: false,
      valid: false,
      provider: 'cloudflare-email',
      message: `Email delivery error: ${msg}`,
      message_vi: `Lỗi gửi email: ${msg}`,
    }, { status: 502 });
  }
}
