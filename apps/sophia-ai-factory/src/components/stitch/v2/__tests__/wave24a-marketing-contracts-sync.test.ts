import { describe, expect, it } from 'vitest';
import { buildM01Content } from '../m01/m01-contract';
import { buildM02Content } from '../m02/m02-contract';
import { buildM08Content } from '../m08/m08-contract';
import { generateMetadata as generateFeaturesMetadata } from '@/app/[locale]/features/page';
import { generateMetadata as generatePricingMetadata } from '@/app/[locale]/pricing/page';

const BANNED_CLAIMS_AND_RAILS_REGEX =
  /\bPayOS\b|VietQR|NAPAS|pilot_14d|\bPolar\b|PayPal|SOC 2|SG-01-VPC|\$0\.042|\bD-ID\b/i;

const STALE_ZAI_V2_REGEX = /ZAi (?:Deal )?Radar v2|ZAi v2|ZAI_RADAR_V2|ZAI V2/i;
const CLI_28_REGEX = /28 (?:lệnh )?CLI/i;
const MCP_33_REGEX = /33 (?:công cụ )?(?:Dual Local\/Cloud |dual )?MCP|28 CLI \+ 33 MCP/i;

describe('Wave-24A marketing contracts sync (M01 / M02 / M08 & SEO metadata)', () => {
  it('upgrades M01 (vi & en) to ZAi Safety Shield v3 (95.5%), Dual-Read GEO Hub, HyperFrames & preserves 4-Light / 5-Dark topology', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildM01Content(locale, false);
      const serialized = JSON.stringify(content);

      // Topology & section counts locked
      expect(content.deskLightNodes).toHaveLength(4);
      expect(content.deskDarkNodes).toHaveLength(5);
      expect(content.stages).toHaveLength(3);
      expect(content.tracks).toHaveLength(2);
      expect(content.securityCards).toHaveLength(4);
      expect(content.faqs).toHaveLength(4);
      expect(content.brandVersion).toBe('De-AI Commercial v2.0');

      // ZAi Safety Shield v3 + 6 Direct-Brand stacks
      expect(serialized).toContain('ZAi Safety Shield v3');
      expect(serialized).toContain('95.5%');
      expect(serialized).toContain('FirstPromoter');
      expect(serialized).toContain('Rewardful');
      expect(serialized).toContain('Tolt');
      expect(serialized).toContain('PromoteKit');
      expect(serialized).toMatch(/2-hop/i);
      expect(serialized).toContain('ITP');
      expect(serialized).toContain('zai sentinel');

      // Dual-Read GEO Hub + HyperFrames + Clipper + 5-Gate + MASTER Kit
      expect(serialized).toContain('Dual-Read GEO Hub');
      expect(serialized).toContain('/review');
      expect(serialized).toContain('/compare');
      expect(serialized).toContain('/best');
      expect(serialized).toContain('/deals');
      expect(serialized).toContain('/md');
      expect(serialized).toContain('HyperFrames 60fps');
      expect(serialized).toContain('Apache-2.0');
      expect(serialized).toContain('16:9');
      expect(serialized).toContain('5-Gate');
      expect(serialized).toContain('ZAi Marketing Kit');
      expect(serialized).toMatch(CLI_28_REGEX);
      expect(serialized).toMatch(MCP_33_REGEX);
      expect(serialized).toContain('Apache-2.0 BYOC');
      expect(serialized).not.toContain('NOWPayments');

      // Zero stale v2 or banned rails/claims
      expect(serialized).not.toMatch(STALE_ZAI_V2_REGEX);
      expect(serialized).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);

      // Exercise vnRailsEnabled=true branch cleanly
      const pilotMode = buildM01Content(locale, true);
      expect(pilotMode.pilotEnabled).toBe(true);
      expect(pilotMode.faqs).toHaveLength(4);
    }
  });

  it('upgrades M02 (vi & en) to ZAi Safety Shield v3 (95.5%), Dual-Read GEO Hub & HyperFrames with zero banned claims', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildM02Content(locale);
      const serialized = JSON.stringify(content);

      expect(content.nodes).toHaveLength(4);
      expect(content.stages).toHaveLength(5);
      expect(content.tracks).toHaveLength(2);
      expect(content.guarantees).toHaveLength(3);
      expect(content.workflowSteps).toHaveLength(4);

      expect(serialized).toContain('ZAi Safety Shield v3');
      expect(serialized).toContain('95.5%');
      expect(serialized).toContain('FirstPromoter');
      expect(serialized).toContain('Rewardful');
      expect(serialized).toContain('Tolt');
      expect(serialized).toContain('PromoteKit');
      expect(serialized).toContain('zai sentinel');
      expect(serialized).toContain('Dual-Read GEO Hub');
      expect(serialized).toContain('/review');
      expect(serialized).toContain('/compare');
      expect(serialized).toContain('/best');
      expect(serialized).toContain('/deals');
      expect(serialized).toContain('HyperFrames 60fps');
      expect(serialized).toContain('ZAi Marketing Kit');
      expect(serialized).toMatch(CLI_28_REGEX);
      expect(serialized).toMatch(MCP_33_REGEX);

      expect(serialized).not.toMatch(STALE_ZAI_V2_REGEX);
      expect(serialized).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);
    }
  });

  it('upgrades M08 (vi & en) with ZAi Safety Shield v3, Dual-Read GEO Hub & full VIP MASTER $4,999 workstation stack', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildM08Content(locale, false);
      const serialized = JSON.stringify(content);

      expect(content.tiers).toHaveLength(4);
      expect(content.paymentRails).toHaveLength(1);
      expect(content.paymentRails[0]?.name).toContain('Apache-2.0 BYOC');
      expect(content.paymentRails[0]?.name).not.toContain('NOWPayments');

      // All tiers upgraded away from ZAi v2
      expect(serialized).toContain('ZAi Safety Shield v3');
      expect(serialized).toContain('95.5%');
      expect(serialized).toContain('Dual-Read GEO Hub');
      expect(serialized).toContain('/review');
      expect(serialized).toContain('/compare');
      expect(serialized).toContain('/best');
      expect(serialized).toContain('/deals');
      expect(serialized).toContain('HyperFrames 60fps');
      expect(serialized).toContain('Veo 3.1');
      expect(serialized).toContain('5-Gate Viral');

      // VIP MASTER Lifetime White-Label deep workstation copy (numeric backend price preserved, hardcoded $4,999 copy removed)
      const masterTier = content.tiers.find((tier) => tier.id === 'MASTER');
      expect(masterTier).toBeDefined();
      expect(masterTier?.monthlyPrice).toBe(4999);
      const masterSerialized = JSON.stringify(masterTier);
      expect(masterSerialized).not.toContain('$4,999');
      expect(masterSerialized).toContain('VIP MASTER');
      expect(masterSerialized).toContain('White-Label');
      expect(masterSerialized).toContain('ZAi Marketing Kit Harness');
      expect(masterSerialized).toMatch(CLI_28_REGEX);
      expect(masterSerialized).toMatch(MCP_33_REGEX);
      expect(masterSerialized).toContain('20 zai-local stdio');
      expect(masterSerialized).toContain('13 Sophia /api/mcp');
      expect(masterSerialized).toContain('Claude Code Director Mode');
      expect(masterSerialized).toContain('authoredCreativeOverrides');
      expect(masterSerialized).toContain('90+/100');
      expect(masterSerialized).toContain('Exit-7');
      expect(masterSerialized).toContain('${secret:NAME}');
      expect(masterSerialized).toContain('24/7 zai sentinel');
      expect(masterSerialized).toContain('127.0.0.1:4310');
      expect(masterSerialized).toContain('SQLite WAL');
      expect(masterSerialized).toContain('BYOS R2');
      expect(masterSerialized).toContain('Sovereign White-Label');

      // Matrix & FAQ coverage
      expect(content.matrixRows.length).toBeGreaterThanOrEqual(7);
      expect(content.faqs).toHaveLength(3);
      expect(serialized).toContain('Apache-2.0 BYOC');
      expect(serialized).not.toContain('NOWPayments');

      // Zero stale v2 or banned rails/claims
      expect(serialized).not.toMatch(STALE_ZAI_V2_REGEX);
      expect(serialized).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);

      // Exercise vnRailsEnabled=true branch
      const unlocked = buildM08Content(locale, true);
      expect(unlocked.paymentRails).toHaveLength(2);
    }
  });

  it('upgrades /features and /pricing SEO metadata (vi & en) to ZAi Safety Shield v3 & VIP MASTER $4,999', async () => {
    for (const locale of ['vi', 'en'] as const) {
      const featuresMeta = await generateFeaturesMetadata({
        params: Promise.resolve({ locale }),
      });
      const featuresText = `${String(featuresMeta.title)} ${String(featuresMeta.description)}`;
      expect(featuresText).toContain('ZAi Safety Shield v3');
      expect(featuresText).toContain('95.5%');
      expect(featuresText).toContain('Dual-Read GEO Hub');
      expect(featuresText).toContain('HyperFrames 60fps');
      expect(featuresText).not.toMatch(STALE_ZAI_V2_REGEX);
      expect(featuresText).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);

      const pricingMeta = await generatePricingMetadata({
        params: Promise.resolve({ locale }),
      });
      const pricingText = `${String(pricingMeta.title)} ${String(pricingMeta.description)}`;
      expect(pricingText).toContain('ZAi Safety Shield v3');
      expect(pricingText).toContain('95.5%');
      expect(pricingText).toContain('VIP MASTER');
      expect(pricingText).not.toContain('$4,999');
      expect(pricingText).toContain('27 CLI + 29 MCP');
      expect(pricingText).toContain('Apache-2.0 BYOC');
      expect(pricingText).not.toContain('NOWPayments');
      expect(pricingText).not.toMatch(STALE_ZAI_V2_REGEX);
      expect(pricingText).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);
    }
  });
});
