import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import enMessages from '../../../../../messages/en.json';
import viMessages from '../../../../../messages/vi.json';
import { buildM01Content } from '../m01/m01-contract';
import { buildM02Content } from '../m02/m02-contract';
import { buildM04Content } from '../m04/m04-contract';
import { buildM08Content } from '../m08/m08-contract';
import { buildM10Content } from '../m10/m10-contract';
import { buildM12Content } from '../m12/m12-contract';
import { buildU26Content } from '../u26/u26-contract';
import { U26ScreenSwitch } from '../u26/u26-screen-switch';
import { buildSecondaryPagePayload } from '@/seed/aeo/secondary-surfaces-catalog';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import { UNIFIED_TIERS } from '@/seed/config/tiers/unified-limits';
import { isNowPaymentsFeatureEnabled } from '@/seed/config/flags';
import { ZAI_VERIFIED_DEALS, findVerifiedZaiDeal } from '@/tree/affiliate/zai-radar/zai-verified-index';
import { CURATED_COMPARISONS } from '@/tree/affiliate/geo-landing/geo-affiliate-curated-comparisons';
import { resolveGeoReviewPage, buildReviewMarkdown } from '@/tree/affiliate/geo-landing';
import {
  SOPHIA_SELF_SELLING_STRATEGY_BRIEF,
  synthesizeDefaultMarketingStrategyBrief,
} from '@/tree/mcp-video-agent/marketing-execution/global-marketing-strategy-brief';
import { COMMISSION_ROWS } from '@/app/[locale]/affiliate/join/view/commission-table';
import { AffiliateLandingView } from '@/app/[locale]/affiliate/components/affiliate-landing-view';
import { PublicLandingView } from '@/app/[locale]/partner/portal/public-landing-view';
import ContactPage from '@/app/[locale]/contact/page';
import { getGuideOutcomeHubCopy } from '@/app/[locale]/guide/guide-outcome-first-data';

const FORBIDDEN_PUBLIC_TOKENS =
  /\bUSDT\b|\bNOWPayments\b|\bPayPal\b|\bPolar\b|\bPayOS\b|VietQR|\bD-ID\b|ZAi (?:Deal )?Radar v2/i;

describe('Wave 94 — Project Ouroboros Self-Selling UI & Pure-USD KYB-Clean Storefront', () => {
  it('enforces Pure Fiat USD currency & 0 forbidden public payment/stale tokens across M01/M02/M04/M08/M10/M12, CURATED_COMPARISONS & PUBLIC_PRODUCT_TRUTH', () => {
    expect(isNowPaymentsFeatureEnabled()).toBe(false);
    for (const tier of ['BASIC', 'PREMIUM', 'ENTERPRISE', 'MASTER'] as const) {
      expect(UNIFIED_TIERS[tier].currency).toBe('USD');
    }

    expect(PUBLIC_PRODUCT_TRUTH.counts.zaikitManifestEntries).toBe(56);
    expect(PUBLIC_PRODUCT_TRUTH.counts.verifiedDeepScanDeals).toBe(347);
    expect(PUBLIC_PRODUCT_TRUTH.counts.playbooksCount).toBe(5);
    expect(PUBLIC_PRODUCT_TRUTH.counts.pack4kSharedSpineCostUsd).toBe(2.17);

    const surfaces: string[] = [
      JSON.stringify(PUBLIC_PRODUCT_TRUTH),
      JSON.stringify(CURATED_COMPARISONS),
    ];
    for (const locale of ['vi', 'en'] as const) {
      surfaces.push(
        JSON.stringify(buildM01Content(locale, false)),
        JSON.stringify(buildM02Content(locale)),
        JSON.stringify(buildM04Content(locale)),
        JSON.stringify(buildM08Content(locale, false)),
        JSON.stringify(buildM10Content(locale)),
        JSON.stringify(
          buildM12Content(
            locale,
            {
              priceVnd: '1,990,000 VND',
              durationDays: 14,
              includedMcu: 500,
              guaranteedVideos: 0,
              supportEmail: 'support@mekongmind.com',
              termsVersion: '2026-12-v2',
              standardSubscriptionWindowDays: 30,
              masterWindowDays: 14,
              optionAScopeCopy: '',
              optionARefundCopy: '',
            },
            false,
          ),
        ),
      );
    }

    for (const serialized of surfaces) {
      expect(serialized).not.toMatch(FORBIDDEN_PUBLIC_TOKENS);
    }
  });

  it('registers sophia-ai-factory (aff.mekongmind.com) as Flagship Deal #0, resolves /review/sophia-ai-factory (+ /md), and returns SOPHIA_SELF_SELLING_STRATEGY_BRIEF', () => {
    expect(ZAI_VERIFIED_DEALS).toHaveLength(25);
    const deal0 = ZAI_VERIFIED_DEALS[0];
    expect(deal0?.slug).toBe('sophia-ai-factory');
    expect(deal0?.domain).toBe('aff.mekongmind.com');
    expect(deal0?.settlementModel).toBe('brand_direct_to_creator');
    expect(deal0?.weightedScore).toBeGreaterThanOrEqual(90);
    expect(findVerifiedZaiDeal('aff.mekongmind.com')?.slug).toBe('sophia-ai-factory');

    const reviewEn = resolveGeoReviewPage('sophia-ai-factory', { locale: 'en' });
    expect(reviewEn.slug).toBe('sophia-ai-factory');
    expect(reviewEn.brandDomain).toBe('aff.mekongmind.com');
    expect(reviewEn.recurringPct).toBe(30);
    expect(reviewEn.cookieDays).toBe(90);

    const reviewMd = buildReviewMarkdown(reviewEn);
    expect(reviewMd).toContain('Sophia AI Factory');
    expect(reviewMd).toContain('SOPHIA30');

    const resolvedBrief = synthesizeDefaultMarketingStrategyBrief({
      productName: 'Sophia AI Factory',
      productUrl: 'https://aff.mekongmind.com',
      targetDomain: 'aff.mekongmind.com',
    });
    expect(resolvedBrief).toEqual(SOPHIA_SELF_SELLING_STRATEGY_BRIEF);
    expect(resolvedBrief.offerAndBehavioralCounter.cookieWindowDays).toBe(90);
  });

  it('unifies /partner and /affiliate onto D1 COMMISSION_ROWS (30% / 25% / 20% / 10% Pure USD) with zero 28%/35%/USDT drift', () => {
    expect(COMMISSION_ROWS.map((r) => r.rate)).toEqual(['30%', '25%', '20%', '10%']);
    const { container, unmount } = render(<PublicLandingView locale="en" isVi={false} />);
    const text = container.textContent ?? '';
    expect(text).toContain('30%');
    expect(text).toContain('25%');
    expect(text).toContain('20%');
    expect(text).toContain('$499.90 USD');
    expect(text).toContain('/zai-atoz aff.mekongmind.com');
    expect(text).not.toContain('28%');
    expect(text).not.toContain('35%');
    expect(text).not.toMatch(FORBIDDEN_PUBLIC_TOKENS);
    unmount();
  });

  it('renders /contact?intent=turnkey-zai-key&tier=MASTER&ref=partner_alex with B2B USD Invoice panel, sanitized intent, and partner_alex attribution preserved', async () => {
    const element = await ContactPage({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve({
        intent: 'turnkey-zai-key\r\nBcc:evil@example.com',
        tier: 'MASTER',
        ref: 'partner_alex',
      }),
    });
    const { container, unmount } = render(element);
    const text = container.textContent ?? '';

    expect(container.querySelector('[data-testid="b2b-usd-invoice-panel"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="partner-referral-badge"]')?.textContent).toContain(
      'Referred by Partner: partner_alex',
    );
    const invoiceMailto = container.querySelector('[data-testid="b2b-invoice-mailto"]');
    const mailtoHref = invoiceMailto?.getAttribute('href') ?? '';
    expect(mailtoHref).toContain('partner_alex');
    expect(mailtoHref).not.toContain('Bcc%3A');
    expect(text).not.toContain('Bcc:evil@example.com');
    expect(container.querySelector('a[href="mailto:support@mekongmind.com"]')).not.toBeNull();
    expect(text).toContain('Payoneer');
    expect(text).toContain('SWIFT USD');
    expect(text).not.toMatch(FORBIDDEN_PUBLIC_TOKENS);
    unmount();

    const viElement = await ContactPage({
      params: Promise.resolve({ locale: 'vi' }),
      searchParams: Promise.resolve({ ref: 'partner_alex' }),
    });
    const viRender = render(viElement);
    expect(
      viRender.container.querySelector('[data-testid="partner-referral-badge"]')?.textContent,
    ).toContain('Đối tác giới thiệu: partner_alex');
    viRender.unmount();
  });

  it('renders Flagship Deal #0 spotlight in U26ScreenSwitch, localizes AffiliateLandingView links, cleans secondary AEO catalog, and passes validate-design-authority.mjs', () => {
    const stats = {
      totalAffiliates: 1,
      activeAffiliates: 1,
      totalCommissionCents: 0,
      pendingCommissionCents: 0,
      settledCommissionCents: 0,
      availableOffersCount: 25,
      currentPartnerCode: 'partner_alex',
      currentPartnerTier: 'CREATOR',
      currentPartnerRatePct: 30,
      currentPartnerReferrals: 0,
      currentPartnerConversionPct: 0,
      partners: [],
    };
    const u26 = buildU26Content('en', stats);
    expect(u26.selfSellingSpotlight.playCommand).toContain('sophia-self-sell');
    expect(u26.selfSellingSpotlight.atozCommand).toBe('/zai-atoz aff.mekongmind.com');

    const u26Render = render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <U26ScreenSwitch
          locale="en"
          initialStats={stats}
          discoverySlot={<div data-testid="mock-discovery-slot">discovery</div>}
        />
      </NextIntlClientProvider>,
    );
    const discoveryTab = u26Render.container.querySelector('#u26-tab-discovery');
    expect(discoveryTab).not.toBeNull();
    if (discoveryTab) {
      fireEvent.click(discoveryTab);
    }
    const spotlight = u26Render.container.querySelector('[data-testid="u26-self-selling-spotlight"]');
    expect(spotlight).not.toBeNull();
    expect(spotlight?.textContent).toContain('/zai-atoz aff.mekongmind.com');
    expect(spotlight?.textContent).toContain('/zai-play create --slug sophia-self-sell');
    u26Render.unmount();

    const affViRender = render(
      <NextIntlClientProvider locale="vi" messages={viMessages}>
        <AffiliateLandingView locale="vi" signupUrl="/vi/signup" t={(k) => k} />
      </NextIntlClientProvider>,
    );
    const affHrefs = Array.from(affViRender.container.querySelectorAll('a')).map((a) =>
      a.getAttribute('href'),
    );
    expect(affHrefs).toContain('/vi/video-studio');
    expect(affHrefs).toContain('/vi/contact?intent=turnkey-zai-key&tier=MASTER');
    expect(affViRender.container.textContent).toContain('Mở 4-Tab Video Studio');
    affViRender.unmount();

    for (const locale of ['vi', 'en'] as const) {
      const affiliateTermsAeo = JSON.stringify(buildSecondaryPagePayload('affiliate-terms', locale));
      expect(affiliateTermsAeo).not.toMatch(FORBIDDEN_PUBLIC_TOKENS);
      expect(affiliateTermsAeo).toContain('90');
    }

    const guideEn = getGuideOutcomeHubCopy('en');
    const deal0Row = guideEn.outcomeRows.find((r) => r.id === 'self-sell-sophia-deal0');
    expect(deal0Row?.prompt).toContain('/zai-play create --slug sophia-self-sell');
    expect(deal0Row?.prompt).toContain('/zai-atoz aff.mekongmind.com');

    const repoRoot = path.resolve(process.cwd(), '../..');
    const validatorPath = path.resolve(process.cwd(), 'scripts/validate-design-authority.mjs');
    const output = execFileSync('node', [validatorPath], { cwd: repoRoot, encoding: 'utf8' });
    expect(output).toContain('DESIGN_AUTHORITY_PASS');
  });
});
