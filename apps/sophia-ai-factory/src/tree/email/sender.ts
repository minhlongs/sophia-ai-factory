/**
 * Email Sender — Cloudflare Email Service with White-Label Brand Formatting
 *
 * Sends transactional emails via Cloudflare Email Service (native Workers [[send_email]] binding
 * with optional Cloudflare REST API fallback).
 * Injects white-label headers, styling, and footers when branding is provided.
 * Falls back to dry-run when Cloudflare Email Service is not configured (local dev / tests).
 *
 * Layer: tree
 * Allowed imports: @/seed/*, @/tree/*
 *
 * @module tree/email/sender
 */

import { shouldAllowRequest } from '@/seed/security/circuit-breaker';
import { registerEmailSender } from '@/seed/email/email-sender';
import { sendCloudflareEmail } from '@/seed/email/cloudflare-email-client';
import { htmlToText } from '@/tree/email/templates/shared-layout';
import {
  formatWhiteLabelEmail,
  formatWhiteLabelPlainText,
} from '@/tree/branding/email-styler';
import type { WhiteLabelEmailBranding } from '@/tree/branding/email-styler';

export interface EmailParams {
  to: string;
  from?: string;
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string;
  tags?: Array<{ name: string; value: string }>;
  /** Optional agency white-label branding options (MASTER tier) */
  branding?: WhiteLabelEmailBranding | null;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  provider: 'cloudflare-email' | 'dry-run';
}

export async function sendEmail(params: EmailParams): Promise<EmailResult> {
  if (!shouldAllowRequest('email')) {
    throw new Error('[email-sender] Circuit breaker open for email');
  }

  // 1. Resolve 'from' address:
  let from = params.from;
  if (!from) {
    if (params.branding?.emailFromName && params.branding?.customDomain) {
      from = `${params.branding.emailFromName} <noreply@${params.branding.customDomain}>`;
    } else if (params.branding?.emailFromName) {
      from = `${params.branding.emailFromName} <noreply@sophia-ai-factory.agencyos-openclaw.workers.dev>`;
    } else {
      from = process.env.EMAIL_FROM ?? 'Sophia AI <noreply@mekongmind.com>';
    }
  }

  // 2. Resolve 'replyTo' address:
  const replyTo = params.replyTo ?? params.branding?.supportEmail ?? undefined;

  // 3. Apply White-Label Formatting to HTML:
  let finalHtml = params.html;
  if (finalHtml && params.branding) {
    finalHtml = formatWhiteLabelEmail(finalHtml, params.branding);
  }

  // 4. Generate Plain Text Fallback:
  let finalText = params.text;
  if (!finalText && finalHtml) {
    finalText = htmlToText(finalHtml);
  } else if (finalText && params.branding) {
    finalText = formatWhiteLabelPlainText(finalText, params.branding);
  }

  return sendCloudflareEmail({
    to: params.to,
    from,
    subject: params.subject,
    html: finalHtml ?? `<pre>${finalText ?? params.subject}</pre>`,
    text: finalText,
    replyTo,
  });
}

// Auto-register sendEmail with the seed layer email registry
registerEmailSender(sendEmail);
