/**
 * Instagram Graph API constants and helpers
 * @module land/video/publishing/providers/instagram-helpers
 */

import { NonRetriableError } from 'inngest';
import type { PublishMeta } from './publisher-interface';

export const GRAPH_API_VERSION = 'v19.0';
export const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

export const POLL_ATTEMPTS = 10;
export const POLL_INTERVAL_MS = 2000;

export function isInstagramConfigured(): boolean {
  return Boolean(process.env.INSTAGRAM_APP_ID);
}

export function isMockMode(): boolean {
  return !isInstagramConfigured();
}

export function assertInstagramConfigured(): void {
  if (!isInstagramConfigured()) {
    throw new NonRetriableError(
      'PROVIDER_NOT_CONFIGURED: INSTAGRAM_APP_ID is required for Instagram publishing',
    );
  }
}

export interface IGMediaResponse {
  id: string;
  status_code?: string;
}

export interface IGInsightsResponse {
  data?: Array<{ name: string; values?: Array<{ value: number }> }>;
}

const STANDALONE_AD_DISCLOSURE_RE = /(?:^|\s)#ad(?:\b|\s|$)/i;

export function hasStandaloneAdDisclosure(caption: string): boolean {
  return STANDALONE_AD_DISCLOSURE_RE.test(caption);
}

export function buildCaption(meta: PublishMeta): string {
  const hashtags = meta.hashtags.map((h: string) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
  const adCaption = hasStandaloneAdDisclosure(meta.caption) ? meta.caption : `#ad ${meta.caption}`;
  return `${adCaption}\n\n${hashtags}${meta.productLink ? `\n\n${meta.productLink}` : ''}`;
}
