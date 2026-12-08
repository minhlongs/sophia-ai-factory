import { sendOpsAlert } from '@/seed/observability/ops-alert';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, FailureKind } from '@/seed/types/failure-kind';
import { isCloudflareEmailConfigured, sendCloudflareEmail } from '@/seed/email/cloudflare-email-client';
import { ErrorRow } from './types';

export async function callOpenRouter(fingerprints: ErrorRow[]): Promise<string> {
  const openRouterKey = process.env.OPENROUTER_API_KEY ?? null;
  if (!openRouterKey || !fingerprints.length) {
    return 'No errors in the past 24 hours.';
  }

  // RED-TEAM #2: ship ONLY class + fingerprint + count — no raw messages/stacks
  const input = fingerprints.map((r) => ({
    class: r.msg_class,
    fingerprint: r.fingerprint,
    count: r.c,
  }));

  const systemPrompt = 'You are a production reliability assistant. Given error fingerprints and counts (no raw messages), identify the top 3 error classes to investigate. Be concise — 3 bullet points max.';
  const userPrompt = JSON.stringify(input);

  try {
    const content = await (await import('@/seed/inference/openrouter-client')).resilientChatCompletion(
      `System: ${systemPrompt}\n\nUser: ${userPrompt}`,
      {
        openRouterKey,
        anthropicKey: undefined,
        enableFallback: false,
        model: 'openai/gpt-4o-mini',
      }
    );
    return content.trim() || 'No summary available.';
  } catch (err) {
    return `OpenRouter error: ${err instanceof Error ? err.message : String(err)}`;
  }
}

/** The report remains in-platform/email; Telegram receives no report or model output. */
export async function sendTelegram(_message: string) {
  return sendOpsAlert({ severity: 'medium', eventType: 'error_digest' });
}

export async function sendFounderEmail(to: string, subject: string, body: string): Promise<void> {
  const configured = await isCloudflareEmailConfigured();
  if (!configured) return;

  const SERVICE = 'cloudflare-email-error-digest';
  if (!shouldAllowRequest(SERVICE)) return;

  try {
    const res = await sendCloudflareEmail({
      from: 'Sophia Monitor <noreply@sophia-ai-factory.agencyos-openclaw.workers.dev>',
      to: [to],
      subject,
      text: body,
    });
    if (res.success) {
      recordSuccess(SERVICE);
    } else {
      recordFailure(SERVICE, FailureKind.SERVER_ERROR);
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Circuit breaker open')) throw err;
    const kind = classifyError(err);
    recordFailure(SERVICE, kind);
  }
}
