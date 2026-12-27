/**
 * Unit tests for:
 * 1. /vi/guide & /en/guide rendering real localized v3-core.guide.eyebrow (never raw key).
 * 2. All 12 messages/*.json having v3-core.guide.eyebrow, zero $4,999/$4999 copy,
 *    and canonical 30-day refund window for BASIC/PREMIUM/ENTERPRISE.
 * 3. Tier 3 legal & brand firewall (Sophia AI Factory, 2026-12-v2, zero MekongMind
 *    operator attribution, zero pending-legal-review draft labels, non-VN USDT notice).
 * 4. JSON-LD FAQPage on /vi and /en having zero $4,999/$4999 leaks.
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  NON_VN_USDT_JURISDICTION_NOTICE,
  SOPHIA_LEGAL_OPERATOR_NAME,
  SOPHIA_PRIVACY_VERSION,
  SOPHIA_TERMS_VERSION,
} from '@/seed/config/legal-brand-firewall';
import {
  OPTION_A_PILOT_CONTRACT,
  OPTION_A_PILOT_AGREEMENT_HASH,
  computeOptionAAgreementHash,
} from '@/seed/config/tiers/option-a-pilot-contract';
import { buildM10Content } from '@/components/stitch/v2/m10/m10-contract';
import { buildM12Content } from '@/components/stitch/v2/m12/m12-contract';
import { buildM08Content } from '@/components/stitch/v2/m08/m08-contract';
import { buildCorePagePayload } from '@/seed/aeo';
import { buildJsonLdGraph } from '@/tree/aeo';

const MESSAGES_DIR = path.resolve(process.cwd(), 'messages');
const LOCALE_FILES = fs
  .readdirSync(MESSAGES_DIR)
  .filter((f) => f.endsWith('.json'))
  .sort();

describe('Guide i18n eyebrow, $4,999 copy cleanup, and Tier 3 legal firewall', () => {
  it('defines real localized v3-core.guide.eyebrow in vi.json, en.json, and all 12 locales', () => {
    expect(LOCALE_FILES.length).toBeGreaterThanOrEqual(12);

    for (const file of LOCALE_FILES) {
      const json = JSON.parse(fs.readFileSync(path.join(MESSAGES_DIR, file), 'utf8')) as {
        'v3-core'?: { guide?: { eyebrow?: string } };
      };
      const eyebrow = json['v3-core']?.guide?.eyebrow;
      expect(eyebrow, `${file} missing v3-core.guide.eyebrow`).toBeTruthy();
      expect(eyebrow!.toLowerCase()).not.toContain('v3-core.guide.eyebrow');
      expect(eyebrow!.toUpperCase()).not.toContain('V3-CORE.GUIDE.EYEBROW');
    }

    const viJson = JSON.parse(fs.readFileSync(path.join(MESSAGES_DIR, 'vi.json'), 'utf8')) as {
      'v3-core': { guide: { eyebrow: string } };
    };
    const enJson = JSON.parse(fs.readFileSync(path.join(MESSAGES_DIR, 'en.json'), 'utf8')) as {
      'v3-core': { guide: { eyebrow: string } };
    };
    expect(viJson['v3-core'].guide.eyebrow).toContain('HƯỚNG DẪN');
    expect(enJson['v3-core'].guide.eyebrow).toContain('OPERATING GUIDE');
  });

  it('has zero $4,999/$4999 strings and aligns BASIC/PREMIUM/ENTERPRISE refund window to 30 days across all locales', () => {
    for (const file of LOCALE_FILES) {
      const raw = fs.readFileSync(path.join(MESSAGES_DIR, file), 'utf8');
      expect(raw, `${file} leaked $4,999 or $4999`).not.toMatch(/\$4,?999/);
      expect(raw, `${file} leaked MekongMind operator copy`).not.toContain('MekongMind');

      const parsed = JSON.parse(raw) as {
        landing?: { pricing?: { faq_3_a?: string } };
      };
      const faq3 = parsed.landing?.pricing?.faq_3_a ?? '';
      expect(faq3, `${file} landing.pricing.faq_3_a still says 7 days`).not.toContain('7 days');
      expect(faq3, `${file} landing.pricing.faq_3_a should mention 30`).toContain('30');
    }
  });

  it('keeps JSON-LD FAQPage on /vi and /en free of $4,999/$4999 and includes non-VN USDT notice', () => {
    for (const locale of ['vi', 'en'] as const) {
      const payload = buildCorePagePayload('home', locale);
      const graph = buildJsonLdGraph(payload);
      const faqNode = graph['@graph'].find((n) => n['@type'] === 'FAQPage');
      expect(faqNode).toBeDefined();

      const serializedFaq = JSON.stringify(faqNode);
      expect(serializedFaq).not.toMatch(/\$4,?999/);
      expect(serializedFaq).toMatch(/non-V(N|ietnam) jurisdiction/i);
    }
  });

  it('enforces Tier 3 legal & brand firewall on M10 Privacy, M12 Terms, M08 Pricing, and Option A contract', async () => {
    expect(SOPHIA_LEGAL_OPERATOR_NAME).toBe('Sophia AI Factory');
    expect(SOPHIA_TERMS_VERSION).toBe('2026-12-v2');
    expect(SOPHIA_PRIVACY_VERSION).toBe('2026-12-v2');

    // Option A contract hash stays cryptographically verified
    expect(OPTION_A_PILOT_CONTRACT.brandName).toBe(SOPHIA_LEGAL_OPERATOR_NAME);
    expect(OPTION_A_PILOT_CONTRACT.termsVersion).toBe(SOPHIA_TERMS_VERSION);
    expect(await computeOptionAAgreementHash()).toBe(OPTION_A_PILOT_AGREEMENT_HASH);

    for (const locale of ['vi', 'en'] as const) {
      const m10 = buildM10Content(locale);
      const m10Serialized = JSON.stringify(m10);
      expect(m10.policyVersion).toBe(SOPHIA_PRIVACY_VERSION);
      expect(m10Serialized).not.toContain('MekongMind');
      expect(m10Serialized).toContain(NON_VN_USDT_JURISDICTION_NOTICE[locale]);

      const m12 = buildM12Content(locale, {
        priceVnd: '1.990.000 VND',
        durationDays: 14,
        includedMcu: 500,
        guaranteedVideos: 0,
        supportEmail: OPTION_A_PILOT_CONTRACT.supportEmail,
        termsVersion: OPTION_A_PILOT_CONTRACT.termsVersion,
        standardSubscriptionWindowDays: 30,
        masterWindowDays: 14,
        optionAScopeCopy: '',
        optionARefundCopy: '',
      });
      const m12Serialized = JSON.stringify(m12);
      expect(m12.heroEyebrow).toContain(SOPHIA_TERMS_VERSION);
      expect(m12Serialized).not.toContain('pending-legal-review');
      expect(m12Serialized).not.toContain('đang chờ luật sư');
      expect(m12Serialized).not.toContain('Pending Final Legal Counsel Review');
      expect(m12Serialized).not.toContain('vận hành bởi MekongMind');
      expect(m12Serialized).not.toContain('operated by MekongMind');
      expect(m12Serialized).toContain(NON_VN_USDT_JURISDICTION_NOTICE[locale]);

      const m08 = buildM08Content(locale, false);
      const m08Serialized = JSON.stringify(m08);
      expect(m08Serialized).not.toMatch(/\$4,?999/);
      expect(m08Serialized).toContain(NON_VN_USDT_JURISDICTION_NOTICE[locale]);
    }
  });
});
