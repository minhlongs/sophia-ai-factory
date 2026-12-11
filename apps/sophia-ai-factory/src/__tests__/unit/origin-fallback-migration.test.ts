/**
 * Regression & coverage suite for Issue #435 — canonical domain fallback migration.
 * Verifies migrated routes, email templates, Telegram formatters, and UI helpers
 * resolve origins via `@/seed/domain` instead of retired legacy hosts.
 */

import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import {
  getDefaultPublicOrigin,
  PRODUCTION_TECHNICAL_HOSTNAME,
  PRODUCTION_TECHNICAL_ORIGIN,
} from '@/seed/domain';
import { GET as getQuickstart } from '@/app/api/sdk/quickstart/route';
import { GET as getCarouselSvg } from '@/app/api/media/carousel-svg/route';
import { magicLinkEmail } from '@/tree/email/email-templates';
import { BASE_URL } from '@/tree/email/templates/shared-layout';
import { matchFaq } from '@/tree/telegram/handlers/faq-handler';
import { buildTelegramMessage as buildTreeDigestMsg } from '@/tree/signals/digest/telegram-poster';
import { buildTelegramMessage as buildForestDigestMsg } from '@/forest/telemetry/digest/telegram-poster';
import { NOT_PAIRED_MSG } from '@/land/openclaw-telegram/handlers/info-handler-formatters';
import { buildTrackingUrl } from '@/components/stitch/screens/affiliates/drawer/types';

const LEGACY_HOSTS = [
  'agencyos-openclaw.workers.dev',
  'sophia-ai-factory.pages.dev',
];

function assertNoLegacyHost(text: string): void {
  for (const host of LEGACY_HOSTS) {
    expect(text).not.toContain(host);
  }
}

describe('Issue #435 — Canonical Origin Fallback Migration', () => {
  it('GET /api/sdk/quickstart emits canonical origin without legacy hosts', async () => {
    const req = new NextRequest('https://sophia-ai-factory.minhlong-rice.workers.dev/api/sdk/quickstart?surface=all');
    const res = await getQuickstart(req);
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain(getDefaultPublicOrigin());
    assertNoLegacyHost(body);
  });

  it('GET /api/media/carousel-svg defaults footerUrl to PRODUCTION_TECHNICAL_HOSTNAME', async () => {
    const req = new NextRequest('https://sophia-ai-factory.minhlong-rice.workers.dev/api/media/carousel-svg?title=Demo');
    const res = await getCarouselSvg(req);
    expect(res.status).toBe(200);
    const svg = await res.text();
    expect(svg).toContain(`${PRODUCTION_TECHNICAL_HOSTNAME}/api/r/demo`);
    assertNoLegacyHost(svg);
  });

  it('GET /api/media/carousel-svg honors explicit url query param', async () => {
    const req = new NextRequest('https://sophia-ai-factory.minhlong-rice.workers.dev/api/media/carousel-svg?url=custom.example/r/1');
    const res = await getCarouselSvg(req);
    expect(res.status).toBe(200);
    const svg = await res.text();
    expect(svg).toContain('custom.example/r/1');
  });

  it('transactional email templates and shared layout use canonical origin', () => {
    const html = magicLinkEmail('tok_123');
    expect(html).toContain(`${getDefaultPublicOrigin()}/api/auth/callback?token=tok_123`);
    assertNoLegacyHost(html);
    assertNoLegacyHost(BASE_URL);
  });

  it('Telegram FAQ, digest posters, and OpenClaw formatter use canonical host/origin', () => {
    const faq = matchFaq('api key');
    expect(faq).toContain(`${PRODUCTION_TECHNICAL_HOSTNAME}/vi/guide/integrations`);
    assertNoLegacyHost(faq ?? '');

    const treeMsg = buildTreeDigestMsg({ tldr: 'Weekly summary', weekLabel: 'W50' });
    expect(treeMsg).toContain(`_${PRODUCTION_TECHNICAL_HOSTNAME}_`);
    assertNoLegacyHost(treeMsg);

    const forestMsg = buildForestDigestMsg({ tldr: 'Telemetry summary', weekLabel: 'W50' });
    expect(forestMsg).toContain(`_${PRODUCTION_TECHNICAL_HOSTNAME}_`);
    assertNoLegacyHost(forestMsg);

    expect(NOT_PAIRED_MSG).toContain(`${getDefaultPublicOrigin()}/dashboard/settings`);
    assertNoLegacyHost(NOT_PAIRED_MSG);
  });

  it('client affiliate drawer buildTrackingUrl uses deterministic PRODUCTION_TECHNICAL_ORIGIN fallback', () => {
    const fallbackUrl = buildTrackingUrl(undefined, 'offer_1', 'sub_a');
    expect(fallbackUrl).toBe(`${PRODUCTION_TECHNICAL_ORIGIN}/r/offer_1?sub_id=sub_a`);
    assertNoLegacyHost(fallbackUrl);

    const directUrl = buildTrackingUrl('https://merchant.example/p', 'offer_1', 'sub_a');
    expect(directUrl).toBe('https://merchant.example/p?via=sophia&sub_id=sub_a');
  });
});
