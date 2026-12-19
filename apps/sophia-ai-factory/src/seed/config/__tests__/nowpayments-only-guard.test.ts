import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildM08Content } from '@/components/stitch/v2/m08/m08-contract';
import { isPayOsEnabled, isVnPaymentRailsEnabled } from '../flags';

const APP_ROOT = process.cwd();
const REPO_ROOT = path.resolve(APP_ROOT, '../..');

const FORBIDDEN_ACTIVE_VN_RAIL_PATTERN =
  /\bPayOS\b|VietQR|Chuyển khoản QR VN|Vietnam QR|NAPAS 247|1\.990\.000|1,990,000/;

const CUSTOMER_FACING_GUARDED_FILES = [
  'src/components/stitch/v2/u06/u06-contract.ts',
  'src/components/stitch/v2/u06/u06-golden-desk-dark.tsx',
  'src/components/stitch/v2/u06/u06-golden-desk-light.tsx',
  'src/components/stitch/v2/m08/m08-contract.ts',
  'src/components/stitch/v2/m09/m09-contract.ts',
  'src/components/stitch/v2/m11/m11-contract.ts',
  'src/components/stitch/v2/m12/m12-contract.ts',
  'src/components/stitch/v2/u30/u30-contract.ts',
  'src/components/stitch/screens/pricing/view/pricing-roi-summary-card.tsx',
  'src/components/stitch/screens/pricing/view/pricing-page-view.tsx',
  'src/components/stitch/screens/checkout/order-summary.tsx',
  'src/app/[locale]/pricing/page.tsx',
  'src/app/[locale]/solutions/[use-case]/view/solution-hero.tsx',
  'src/app/[locale]/affiliate/leaderboard/page.tsx',
  'src/forest/components/dashboard-aeo/dashboard-modules-catalog.ts',
  'src/seed/aeo/ground-truth-catalog.ts',
  'src/app/[locale]/(app)/creator/studio/components/studio-stats-header.tsx',
  'src/app/[locale]/(app)/creator/studio/components/create-withdrawal-modal.tsx',
  'src/components/affiliates/workspace/workspace-partner-network-card.tsx',
  'src/components/affiliates/workspace/workspace-partner-recruit-form.tsx',
  'src/tree/handover/runbook/sop-04-to-06.ts',
  'src/seed/guide/guide-backend-pillars-part1.ts',
  'src/seed/guide/guide-backend-pillars-part2.ts',
  'src/app/[locale]/guide/guide-quickstart-2026.tsx',
] as const;

describe('NOWPayments-Only & Dormant VN Payment Rails Guard', () => {
  const originalFeaturePayOs = process.env.FEATURE_PAYOS;

  afterEach(() => {
    if (originalFeaturePayOs === undefined) {
      delete process.env.FEATURE_PAYOS;
    } else {
      process.env.FEATURE_PAYOS = originalFeaturePayOs;
    }
  });

  it('keeps FEATURE_PAYOS = "false" in wrangler.toml until explicit founder unlock', () => {
    const wranglerPath = path.join(APP_ROOT, 'wrangler.toml');
    const content = fs.readFileSync(wranglerPath, 'utf8');
    expect(content).toMatch(/^FEATURE_PAYOS\s*=\s*"false"/m);
    expect(content).not.toMatch(/^FEATURE_PAYOS\s*=\s*"true"/m);
  });

  it('fails closed in isPayOsEnabled() and isVnPaymentRailsEnabled() when unset or false', () => {
    delete process.env.FEATURE_PAYOS;
    expect(isPayOsEnabled()).toBe(false);
    expect(isVnPaymentRailsEnabled()).toBe(false);

    process.env.FEATURE_PAYOS = 'false';
    expect(isPayOsEnabled()).toBe(false);
    expect(isVnPaymentRailsEnabled()).toBe(false);

    process.env.FEATURE_PAYOS = 'true';
    expect(isPayOsEnabled()).toBe(true);
    expect(isVnPaymentRailsEnabled()).toBe(true);
  });

  it.each(CUSTOMER_FACING_GUARDED_FILES)(
    'does not advertise active VN payment/QR rails in %s',
    (relPath) => {
      const fullPath = path.join(APP_ROOT, relPath);
      const source = fs.readFileSync(fullPath, 'utf8');
      expect(source).not.toMatch(FORBIDDEN_ACTIVE_VN_RAIL_PATTERN);
    },
  );

  it('buildM08Content exposes NOWPayments USDT only with zero VN rail or Option A leaks by default', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildM08Content(locale, false);
      const renderedText = [
        content.heroSubtitle,
        content.paymentRailsBody,
        content.footerNote,
        ...content.paymentRails.flatMap((r) => [r.name, r.badge, r.detail]),
        ...content.faqs.flatMap((f) => [f.question, f.answer]),
      ].join(' ');
      expect(renderedText).toContain('NOWPayments');
      expect(renderedText).not.toMatch(FORBIDDEN_ACTIVE_VN_RAIL_PATTERN);
      expect(renderedText).not.toMatch(/Option A/i);
    }
  });

  it('locks the NOWPayments-ONLY / VN QR STANDBY rule in AGENTS.md and CLAUDE.md', () => {
    const agentsMd = fs.readFileSync(path.join(REPO_ROOT, 'AGENTS.md'), 'utf8');
    const appClaudeMd = fs.readFileSync(path.join(APP_ROOT, 'CLAUDE.md'), 'utf8');

    for (const doc of [agentsMd, appClaudeMd]) {
      expect(doc).toContain('NOWPayments');
      expect(doc).toContain('FEATURE_PAYOS="false"');
      expect(doc).toMatch(/STANDBY/i);
    }
  });
});
