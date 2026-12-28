import { describe, expect, it } from 'vitest';
import { buildM01Content } from '../m01/m01-contract';
import { buildM02Content } from '../m02/m02-contract';
import { buildM04Content } from '../m04/m04-contract';
import { buildM08Content } from '../m08/m08-contract';
import { buildU01Content } from '../u01/u01-contract';
import { CURATED_COMPARISONS } from '@/tree/affiliate/geo-landing/geo-affiliate-curated-comparisons';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import { generateMetadata as generateFeaturesMetadata } from '@/app/[locale]/features/page';
import { generateMetadata as generatePricingMetadata } from '@/app/[locale]/pricing/page';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

const BANNED_CLAIMS_AND_RAILS_REGEX =
  /\bPayOS\b|VietQR|NAPAS|pilot_14d|\bPolar\b|PayPal|SOC 2|SG-01-VPC|\$0\.042|\bD-ID\b/i;

const FORBIDDEN_VAULT_TOKENS_REGEX =
  /apps\/zen-affiliate-intelligence|zai-harness-vault|zai-edge-worker|LICENSE-COMMERCIAL\.md|agencyos-openclaw\.workers\.dev/i;

const STALE_ZAI_V2_REGEX = /ZAi (?:Deal )?Radar v2|ZAi v2|ZAI_RADAR_V2|ZAI V2/i;
const STALE_CLI_MCP_REGEX =
  /28 (?:lệnh )?CLI|27 CLI|29 (?:lệnh |Lệnh )?CLI|29 MCP|48 (?:công cụ )?(?:Dual Local\/Cloud |Dual )?MCP|20 zai-local|13 Sophia \/api\/mcp|13 \/api\/mcp|15 Sophia \/api\/mcp|54 \.claude|58 \.claude/i;
const LIVE_CLI_REGEX = new RegExp(`${COUNTS.zaiCliTopCommands} (?:lệnh |Lệnh )?CLI`, 'i');
const LIVE_MCP_REGEX = new RegExp(
  `${COUNTS.dualTotalMcpTools} (?:công cụ )?(?:Dual Local\\/Cloud |Dual )?MCP|${COUNTS.zaiCliTopCommands} CLI \\+ ${COUNTS.dualTotalMcpTools} Dual MCP`,
  'i',
);

describe('Marketing contracts sync (M01 / M02 / M08 / U01 & SEO metadata)', () => {
  it('syncs M01 (vi & en) to live PUBLIC_PRODUCT_TRUTH CLI/MCP/.claude counts & preserves 4-Light / 5-Dark topology', () => {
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

      // Dual-Read GEO Hub + HyperFrames + Clipper + 5-Gate + MASTER Kit (live PUBLIC_PRODUCT_TRUTH counts)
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
      expect(serialized).toMatch(LIVE_CLI_REGEX);
      expect(serialized).toMatch(LIVE_MCP_REGEX);
      expect(serialized).toContain(`${COUNTS.zaiLocalMcpTools} zai-local`);
      expect(serialized).toContain(`${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp`);
      expect(serialized).toContain(`${COUNTS.zaikitManifestEntries} .claude`);
      expect(serialized).toContain('ZAI_MCP_KEY');
      expect(serialized).toContain('RemoteZAiMcpAdapter');
      expect(serialized).toContain('-14 LUFS');
      expect(serialized).toContain('-1.0 dBTP');
      expect(serialized).toContain('SceneTakeLock');
      expect(serialized).toContain('48kHz');
      expect(serialized).toContain('C2PA');
      expect(serialized).toContain('1-Long -> 3-5 Shorts');
      expect(serialized).toContain('Apache-2.0 BYOC');
      expect(serialized).not.toContain('NOWPayments');

      // Zero stale v2, stale counts, vault tokens, or banned rails/claims
      expect(serialized).not.toMatch(STALE_ZAI_V2_REGEX);
      expect(serialized).not.toMatch(STALE_CLI_MCP_REGEX);
      expect(serialized).not.toMatch(FORBIDDEN_VAULT_TOKENS_REGEX);
      expect(serialized).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);

      // Exercise vnRailsEnabled=true branch cleanly
      const pilotMode = buildM01Content(locale, true);
      expect(pilotMode.pilotEnabled).toBe(true);
      expect(pilotMode.faqs).toHaveLength(4);
    }
  });

  it('syncs M02 (vi & en) to live PUBLIC_PRODUCT_TRUTH CLI/MCP/.claude counts with zero banned claims', () => {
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
      expect(serialized).toMatch(LIVE_CLI_REGEX);
      expect(serialized).toMatch(LIVE_MCP_REGEX);
      expect(serialized).toContain(`${COUNTS.zaiLocalMcpTools} zai-local`);
      expect(serialized).toContain(`${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp`);
      expect(serialized).toContain(`${COUNTS.zaikitManifestEntries} .claude`);
      expect(serialized).toContain('ZAI_MCP_KEY');
      expect(serialized).toContain('-14 LUFS');
      expect(serialized).toContain('SceneTakeLock');

      expect(serialized).not.toMatch(STALE_ZAI_V2_REGEX);
      expect(serialized).not.toMatch(STALE_CLI_MCP_REGEX);
      expect(serialized).not.toMatch(FORBIDDEN_VAULT_TOKENS_REGEX);
      expect(serialized).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);
    }
  });

  it('syncs M08 (vi & en) with live PUBLIC_PRODUCT_TRUTH CLI/MCP/.claude counts and NO-SaaS zero-/checkout CTAs', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildM08Content(locale, false);
      const serialized = JSON.stringify(content);

      expect(content.tiers).toHaveLength(4);
      expect(content.paymentRails).toHaveLength(1);
      expect(content.paymentRails[0]?.name).toContain('Apache-2.0 BYOC');
      expect(content.paymentRails[0]?.name).not.toContain('NOWPayments');

      // Default NO-SaaS mode: zero /checkout?tier=... dead-end traps
      expect(serialized).not.toContain('/checkout?tier=');
      const basicTier = content.tiers.find((tier) => tier.id === 'BASIC');
      const premiumTier = content.tiers.find((tier) => tier.id === 'PREMIUM');
      const enterpriseTier = content.tiers.find((tier) => tier.id === 'ENTERPRISE');
      const masterTier = content.tiers.find((tier) => tier.id === 'MASTER');
      expect(basicTier?.ctaHref).toBe('/guide');
      expect(premiumTier?.ctaHref).toBe('/contact?intent=turnkey-zai-key');
      expect(enterpriseTier?.ctaHref).toBe('/contact?intent=turnkey-zai-key');
      expect(masterTier?.ctaHref).toBe('/contact?intent=turnkey-zai-key');

      // Backward-compatible legacy SaaS checkout path when explicitly opted out of NO-SaaS
      const legacySaas = buildM08Content(locale, false, { noSaasMode: false });
      expect(legacySaas.tiers.find((tier) => tier.id === 'BASIC')?.ctaHref).toBe('/checkout?tier=BASIC');
      expect(legacySaas.tiers.find((tier) => tier.id === 'MASTER')?.ctaHref).toBe('/checkout?tier=MASTER');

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
      expect(masterTier).toBeDefined();
      expect(masterTier?.monthlyPrice).toBe(4999);
      const masterSerialized = JSON.stringify(masterTier);
      expect(masterSerialized).not.toContain('$4,999');
      expect(masterSerialized).toContain('VIP MASTER');
      expect(masterSerialized).toContain('White-Label');
      expect(masterSerialized).toContain('ZAi Marketing Kit Harness');
      expect(masterSerialized).toMatch(LIVE_CLI_REGEX);
      expect(masterSerialized).toMatch(LIVE_MCP_REGEX);
      expect(masterSerialized).toContain(`${COUNTS.zaiLocalMcpTools} zai-local stdio [${COUNTS.zaiCoreProfileMcpTools}-Core]`);
      expect(masterSerialized).toContain(`${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp`);
      expect(masterSerialized).toContain('ZAI_MCP_KEY');
      expect(masterSerialized).toContain('RemoteZAiMcpAdapter');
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

      // Zero stale v2, stale counts, vault tokens, or banned rails/claims
      expect(serialized).not.toMatch(STALE_ZAI_V2_REGEX);
      expect(serialized).not.toMatch(STALE_CLI_MCP_REGEX);
      expect(serialized).not.toMatch(FORBIDDEN_VAULT_TOKENS_REGEX);
      expect(serialized).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);

      // Exercise vnRailsEnabled=true branch
      const unlocked = buildM08Content(locale, true);
      expect(unlocked.paymentRails).toHaveLength(2);
    }
  });

  it('removes D-ID from U01 (vi & en) and surfaces NO-SaaS Sovereign BYOC quick-links by default', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildU01Content(locale);
      const serialized = JSON.stringify(content);

      expect(serialized).not.toMatch(/\bD-ID\b/i);
      expect(content.heroSubtitle).toContain('1-Key $10 FAL_KEY');
      expect(content.heroSubtitle).toContain('HeyGen');
      expect(content.heroSubtitle).toContain('ElevenLabs');
      expect(content.heroSubtitle).toContain('OpenRouter');
      expect(content.noSaasNotice).toBeDefined();
      expect(content.noSaasNotice?.quickLinks.map((l) => l.href)).toEqual([
        '/guide',
        '/login',
        '/contact?intent=turnkey-zai-key',
      ]);

      const saasMode = buildU01Content(locale, '/dashboard', undefined, false);
      expect(saasMode.noSaasNotice).toBeUndefined();
    }
  });

  it('syncs /features and /pricing SEO metadata (vi & en) to live PUBLIC_PRODUCT_TRUTH CLI/MCP counts', async () => {
    const cliDualMcpBadge = `${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP`;
    for (const locale of ['vi', 'en'] as const) {
      const featuresMeta = await generateFeaturesMetadata({
        params: Promise.resolve({ locale }),
      });
      const featuresText = `${String(featuresMeta.title)} ${String(featuresMeta.description)}`;
      expect(featuresText).toContain('ZAi Safety Shield v3');
      expect(featuresText).toContain('95.5%');
      expect(featuresText).toContain('Dual-Read GEO Hub');
      expect(featuresText).toContain('HyperFrames 60fps');
      expect(featuresText).toContain(cliDualMcpBadge);
      expect(featuresText).toContain('-14 LUFS');
      expect(featuresText).toContain('SceneTakeLock');
      expect(featuresText).not.toMatch(STALE_ZAI_V2_REGEX);
      expect(featuresText).not.toMatch(STALE_CLI_MCP_REGEX);
      expect(featuresText).not.toMatch(FORBIDDEN_VAULT_TOKENS_REGEX);
      expect(featuresText).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);

      const pricingMeta = await generatePricingMetadata({
        params: Promise.resolve({ locale }),
      });
      const pricingText = `${String(pricingMeta.title)} ${String(pricingMeta.description)}`;
      expect(pricingText).toContain('ZAi Safety Shield v3');
      expect(pricingText).toContain('95.5%');
      expect(pricingText).toContain('VIP MASTER');
      expect(pricingText).not.toContain('$4,999');
      expect(pricingText).toContain(cliDualMcpBadge);
      expect(pricingText).toContain(`${COUNTS.zaiLocalMcpTools} zai-local [${COUNTS.zaiCoreProfileMcpTools}-Core]`);
      expect(pricingText).toContain(`${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp`);
      expect(pricingText).toContain('Apache-2.0 BYOC');
      expect(pricingText).not.toContain('NOWPayments');
      expect(pricingText).not.toMatch(STALE_ZAI_V2_REGEX);
      expect(pricingText).not.toMatch(STALE_CLI_MCP_REGEX);
      expect(pricingText).not.toMatch(FORBIDDEN_VAULT_TOKENS_REGEX);
      expect(pricingText).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);
    }
  });

  it('enforces Wave 94 Pure-USD & zero stale v2 / D-ID invariants on M01, M02, M04, M08 and CURATED_COMPARISONS', () => {
    for (const locale of ['vi', 'en'] as const) {
      const m01 = JSON.stringify(buildM01Content(locale, false));
      const m02 = JSON.stringify(buildM02Content(locale));
      const m04 = JSON.stringify(buildM04Content(locale));
      const m08 = JSON.stringify(buildM08Content(locale, false));

      for (const blob of [m01, m02, m04, m08]) {
        expect(blob).not.toMatch(/\bUSDT\b/i);
        expect(blob).not.toMatch(STALE_ZAI_V2_REGEX);
        expect(blob).not.toMatch(BANNED_CLAIMS_AND_RAILS_REGEX);
      }

      expect(m01).toContain('5-Layer ZAiKit');
      expect(m01).toContain('/zai-play');
      expect(m01).toContain('347');
      expect(m04).toContain('ZAi Safety Shield v3');
      expect(m08).toContain('Pure Fiat USD');
    }

    const comparisonsSerialized = JSON.stringify(CURATED_COMPARISONS);
    expect(comparisonsSerialized).not.toMatch(/\bD-ID\b/i);
    expect(comparisonsSerialized).not.toContain('30fps');
    expect(comparisonsSerialized).not.toContain('39 động cơ');
    expect(comparisonsSerialized).not.toContain('34 engines');
  });
});
