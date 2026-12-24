/**
 * URL-to-Revenue Request Validation
 *
 * Layer: land/factory
 */

import { validatePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import type { URLToRevenueRequest, Channel } from './types';

export function validateRequest(req: URLToRevenueRequest): string | null {
  if (!req.url || !req.url.startsWith('https://')) {
    return 'url must be an HTTPS URL';
  }
  const urlCheck = validatePublicHttpsUrl(req.url);
  if (!urlCheck.ok) {
    return urlCheck.reason;
  }
  if (!req.tenantId || req.tenantId.trim() === '') {
    return 'tenantId is required';
  }
  if (!req.channels || req.channels.length === 0) {
    return 'channels must be a non-empty array';
  }
  const validChannels: Channel[] = ['youtube', 'tiktok', 'instagram'];
  for (const ch of req.channels) {
    if (!validChannels.includes(ch)) {
      return `invalid channel: ${ch}`;
    }
  }
  return null;
}
