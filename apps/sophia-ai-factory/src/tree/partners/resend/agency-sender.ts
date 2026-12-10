/**
 * Agency Outbound Email Sender Formatter & Sanitizer
 *
 * @module tree/partners/resend/agency-sender
 */

import type { AgencyEmailSenderConfig } from './types';

function extractRawSenderParts(config: AgencyEmailSenderConfig): {
  extractedName?: string;
  rawEmail: string;
} {
  if (config.customEmailSender && typeof config.customEmailSender === 'string') {
    const trimmed = config.customEmailSender.trim();
    const angleMatch = trimmed.match(/^([^<]+)<([^>]+)>/);
    if (angleMatch) {
      return { extractedName: angleMatch[1].trim(), rawEmail: angleMatch[2].trim() };
    }
    const bareAngle = trimmed.match(/<([^>]+)>/);
    return { rawEmail: bareAngle ? bareAngle[1].trim() : trimmed };
  }
  if (config.senderEmail && typeof config.senderEmail === 'string') {
    return { rawEmail: config.senderEmail.trim() };
  }
  if (config.customDomain || config.domainName) {
    const domain = (config.customDomain || config.domainName || '').trim().toLowerCase();
    return { rawEmail: `marketing@${domain}` };
  }
  return { rawEmail: 'marketing@agencybrand.com' };
}

function stripAfterNewline(value: string): string {
  return value.includes('\r') || value.includes('\n') ? value.split(/[\r\n]/)[0].trim() : value;
}

/**
 * Formats a clean agency outbound sender string (e.g. "Apex Media <marketing@apexmedia.com>").
 * Prevents email header injection and eliminates all vendor references.
 */
export function getAgencyEmailSender(config: AgencyEmailSenderConfig): string {
  const { extractedName, rawEmail: initialEmail } = extractRawSenderParts(config);

  // 1. Resolve sender display name
  const rawName = stripAfterNewline(
    config.senderName ||
      config.brandName ||
      config.agencyName ||
      extractedName ||
      'Agency Partner'
  );
  const rawEmail = stripAfterNewline(initialEmail);

  // Sanitize name: remove SMTP header keywords, carriage returns, newlines, null bytes, quotes, angle brackets
  const cleanName = rawName
    .replace(/(?:bcc|cc|to|subject)\s*:/gi, '')
    .replace(/[\r\n\0"<>;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Agency Partner';

  // Sanitize email: remove spaces, control characters, quotes, angle brackets, and SMTP header keywords
  let cleanEmail = rawEmail
    .replace(/(?:bcc|cc|to|subject)\s*:/gi, '')
    .replace(/[\s\r\n\0"<>;]/g, '')
    .toLowerCase();

  // If email was subjected to injection with appended text, keep the first valid email part
  const emailMatch = cleanEmail.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch) {
    cleanEmail = emailMatch[0];
  }

  return `${cleanName} <${cleanEmail}>`;
}
