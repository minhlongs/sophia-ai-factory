import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { TIER_CONFIGS } from '@/seed/config/tiers/tier-configs';
import { UNIFIED_TIERS } from '@/seed/config/tiers/unified-limits';
import { NICHE_SLUGS } from '@/seed/config/niche-list';
import { GLOBAL_VIDEO_LOCALES as RUNTIME_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';
import {
  AFFILIATE_NETWORKS_LIST,
  BYOK_PROVIDERS_LIST,
  GLOBAL_VIDEO_LOCALES,
  VERIFIED_ISO_DATE,
  buildAgentDiscoveryManifest,
  buildCorePagePayload,
  buildDeepLinkPromptText,
  buildLlmDeepLinkUrls,
  buildEeatTelemetryProof,
  buildNicheHubPayload,
  buildOpenApiAgentSpec,
  buildSecondaryPagePayload,
  buildSingleNichePayload,
  getAllVerifiedTiersSummary,
  getVerifiedTierSummary,
  redactSecretsFromRecord,
  redactSecretsFromText,
  SECONDARY_SURFACE_META,
  type AeoSecondarySurface,
} from '@/seed/aeo';
import {
  buildJsonLdGraph,
  buildLlmsFullCorpusText,
  buildLlmsFullText,
  buildLlmsIndexText,
  resolveAeoPayloadFromPath,
  serializePageToMarkdown,
} from '@/tree/aeo';
import {
  handleAeoMarkdownNegotiation,
  isAeoMarkdownNegotiatedRequest,
} from '@/middleware/aeo-negotiation';

const BANNED_CLAIMS_AND_RAILS =
  /SOC\s*2|SG-01-VPC|\$0\.042|\bPayOS\b|VietQR|NAPAS|pilot_14d|\bPolar(?:\.sh)?\b|\bPayPal\b/i;

describe('AEO/GEO Single Source of Ground Truth & Dual-Read Engine', () => {
  it('derives verified tier pricing and MCU strictly from TIER_CONFIGS and UNIFIED_TIERS', () => {
    const summary = getAllVerifiedTiersSummary();
    expect(summary).toHaveLength(4);
    expect(summary[0]?.priceUsd).toBe(TIER_CONFIGS.BASIC.price);
    expect(summary[0]?.monthlyMcu).toBe(UNIFIED_TIERS.BASIC.mcuMonthly);
    expect(summary[3]?.priceUsd).toBe(TIER_CONFIGS.MASTER.price);
    expect(summary[3]?.monthlyMcu).toBe(UNIFIED_TIERS.MASTER.mcuMonthly);
    expect(getVerifiedTierSummary('BASIC').priceDisplay).toBe(TIER_CONFIGS.BASIC.priceDisplay);
  });

  it('produces Agent Discovery Manifest (.well-known/agent.json) synced to runtime locales, providers, and networks', () => {
    const manifest = buildAgentDiscoveryManifest();
    expect(VERIFIED_ISO_DATE).toBe('2026-12-23');
    expect(buildEeatTelemetryProof().verifiedIsoDate).toBe('2026-12-23');
    expect(GLOBAL_VIDEO_LOCALES).toBe(RUNTIME_VIDEO_LOCALES);
    expect(manifest.schemaVersion).toBe('2027.1');
    expect(manifest.supportedNicheCount).toBe(NICHE_SLUGS.length);
    expect(manifest.affiliateNetworks).toHaveLength(AFFILIATE_NETWORKS_LIST.length);
    expect(manifest.affiliateNetworks).toEqual([...AFFILIATE_NETWORKS_LIST]);
    expect(manifest.byokProviders[0]).toBe('fal.ai (1-Key Unified Primary)');
    expect(manifest.byokProviders).toEqual([...BYOK_PROVIDERS_LIST]);
    expect(manifest.dualReadProtocol.llmsIndexUrl).toContain('/llms.txt');
    expect(manifest.dualReadProtocol.llmsFullUrl).toContain('/llms-full.txt');
    const endpointPaths = manifest.endpoints.map((ep) => ep.path);
    expect(endpointPaths).toEqual(
      expect.arrayContaining([
        '/api/mcp',
        '/[locale]/review/[slug]',
        '/[locale]/review/[slug]/md',
        '/[locale]/compare/[slug]',
        '/[locale]/compare/[slug]/md',
        '/[locale]/best/[category]',
        '/[locale]/best/[category]/md',
        '/[locale]/deals/[niche]',
        '/[locale]/deals/[niche]/md',
      ]),
    );

    const mcpGet = manifest.endpoints.find((ep) => ep.path === '/api/mcp' && ep.method === 'GET');
    const mcpPost = manifest.endpoints.find((ep) => ep.path === '/api/mcp' && ep.method === 'POST');
    expect(mcpGet).toBeDefined();
    expect(mcpGet?.authRequired).toBe(false);
    expect(mcpGet?.description).toContain('15');
    expect(mcpPost).toBeDefined();
    expect(mcpPost?.authRequired).toBe(true);
    expect(mcpPost?.description).toContain('Bearer <raas_api_key>');
    expect(mcpPost?.description).toContain('MCP 2025-03-26');
    expect(mcpPost?.description).toContain('15');

    for (const token of [
      'ZAi Safety Shield v3',
      '95.5%',
      '2-hop www->app',
      'Safari ITP 7-day cap',
      'zai sentinel',
      'ZAi Marketing Kit Harness',
      '28 CLI commands + 38 Dual Local/Cloud MCP tools',
      'authoredCreativeOverrides',
      'Exit-7',
      'HyperFrames 60fps (Apache-2.0)',
      'Programmatic Dual-Read GEO Hub',
      '/api/mcp',
    ]) {
      expect(manifest.description).toContain(token);
    }
  });

  it('builds bilingual core and niche payloads reflecting all platform subsystems and serializes to YAML Markdown', () => {
    const pricingVi = buildCorePagePayload('pricing', 'vi');
    expect(pricingVi.lastVerifiedIso).toBe('2026-12-23');
    for (const token of [
      '5400K', 'Veo 3.1', 'Microlink', 'WebCodecs', 'Zen Affiliate Intelligence (ZAi)',
      'Split-Screen 60/40', 'Hysteresis 8%', '3-in-1', '/api/track/[id]', 'post_info.is_aigc: true',
      'ZAi Safety Shield v3', '95.5%', 'zai sentinel', 'HyperFrames 60fps',
      'ZAi Marketing Kit', 'authoredCreativeOverrides', '/api/mcp',
      '/[locale]/review/[slug]', '/compare/[slug]', '/best/[category]', '/deals/[niche]',
    ]) {
      expect(pricingVi.answerFirstSummary).toContain(token);
    }

    const guideEn = buildCorePagePayload('guide', 'en');
    expect(guideEn.lastVerifiedIso).toBe('2026-12-23');
    for (const token of [
      'De-AI Commercial KOL Video Factory v2.0',
      '$0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro',
      'V_BE', '6 Direct-Brand SaaS Infrastructures', '4-Tab Unified /[locale]/video-studio',
      '12 Global Native Video Buyer Languages', GLOBAL_VIDEO_LOCALES.join(', '),
      '1.65x Live Demo', '1.85x Spring Zoom', '5 Top-10 Global Conversion Archetypes',
      '-38% to -55%', 'Optional HeyGen Quick Studio', '<4KB Edge Coupon-Lock Micro-Bridge',
      '>= 30 clicks / 0 sales', '5-Gate Multi-Platform Viral Distribution Engine',
      'containsSyntheticMedia: true', 'share_to_feed: true', '+32m/+64m', '127.0.0.1:4310',
      'ZAi Safety Shield v3', '95.5%', 'zai sentinel', 'HyperFrames 60fps',
      'ZAi Marketing Kit', 'authoredCreativeOverrides', '/api/mcp',
      '/[locale]/review/[slug]', '/compare/[slug]', '/best/[category]', '/deals/[niche]',
    ]) {
      expect(guideEn.answerFirstSummary).toContain(token);
    }
    expect((guideEn.howToSteps ?? []).map((s) => s.text).join(' ')).toContain('/video-studio');
    expect(pricingVi.comparisonRows.length).toBeGreaterThanOrEqual(5);
    expect(pricingVi.comparisonRows.length).toBe(guideEn.comparisonRows.length);
    expect(pricingVi.faqs.length).toBeGreaterThanOrEqual(4);
    expect(pricingVi.faqs.length).toBe(guideEn.faqs.length);

    const md = serializePageToMarkdown(pricingVi);
    const mdEn = serializePageToMarkdown(guideEn);
    expect(md).toContain('---');
    expect(md).toContain('surface: "pricing"');
    expect(md).toContain(TIER_CONFIGS.BASIC.priceDisplay);
    expect(md).toContain('Answer-First Summary');
    for (const token of [
      '95.5%', '2-hop www->app', 'Safari ITP', 'zai sentinel',
      'HyperFrames 60fps', 'ZAi Marketing Kit', 'authoredCreativeOverrides', 'Exit-7', '/api/mcp',
    ]) {
      expect(md).toContain(token);
      expect(mdEn).toContain(token);
    }

    const hubEn = buildNicheHubPayload('en');
    expect(hubEn.comparisonRows.length).toBeGreaterThanOrEqual(2);
    expect(hubEn.answerFirstSummary).toContain('1-Key $10 FAL_KEY');

    const singleNiche = buildSingleNichePayload('real-estate', 'vi');
    expect(singleNiche.nicheSlug).toBe('real-estate');
    expect(singleNiche.answerFirstSummary).toContain('4-Tab /video-studio');
  });

  it('builds Schema.org JSON-LD @graph with Organization, SoftwareApplication, WebPage, FAQPage, and HowTo', () => {
    const graphDoc = buildJsonLdGraph(buildCorePagePayload('home', 'en'));
    expect(graphDoc['@context']).toBe('https://schema.org');
    const types = graphDoc['@graph'].map((node) => node['@type']);
    expect(types).toEqual(expect.arrayContaining(['Organization', 'SoftwareApplication', 'WebPage', 'FAQPage', 'HowTo']));
  });

  it('generates /llms.txt and /llms-full.txt corpora with all 51 niche slugs', () => {
    const indexTxt = buildLlmsIndexText();
    const fullTxt = buildLlmsFullCorpusText();
    expect(buildLlmsFullText()).toBe(fullTxt);
    expect(indexTxt).toContain('# Sophia AI Factory');
    expect(indexTxt).toContain('51 industry niches');
    expect(fullTxt).toContain('real-estate');
    expect(fullTxt).toContain('financial-advisor');
    expect(fullTxt).toContain('All 51 Supported AI Video Industry Niches');
    expect(fullTxt).toContain('*Last Verified: 2026-12-23*');
  });

  it('enforces zero banned claims or payment rails and builds safe LLM deep links', () => {
    const allTexts: string[] = [
      buildLlmsIndexText(), buildLlmsFullCorpusText(),
      JSON.stringify(buildAgentDiscoveryManifest()), JSON.stringify(buildOpenApiAgentSpec()),
      buildDeepLinkPromptText({ canonicalUrl: 'https://aff.mekongmind.com/en/pricing', isVi: false }),
      buildDeepLinkPromptText({ canonicalUrl: 'https://aff.mekongmind.com/vi/pricing', isVi: true }),
      JSON.stringify(buildCorePagePayload('home', 'en')), JSON.stringify(buildCorePagePayload('home', 'vi')),
      JSON.stringify(buildCorePagePayload('pricing', 'vi')), JSON.stringify(buildCorePagePayload('guide', 'en')),
      JSON.stringify(buildNicheHubPayload('en')), JSON.stringify(buildNicheHubPayload('vi')),
      JSON.stringify(buildSingleNichePayload('saas', 'en')), JSON.stringify(buildSingleNichePayload('saas', 'vi')),
      ...(Object.keys(SECONDARY_SURFACE_META) as AeoSecondarySurface[]).flatMap((s) => [
        JSON.stringify(buildSecondaryPagePayload(s, 'en')), JSON.stringify(buildSecondaryPagePayload(s, 'vi')),
      ]),
    ];
    for (const text of allTexts) {
      expect(text).not.toMatch(BANNED_CLAIMS_AND_RAILS);
    }

    const deepLinks = buildLlmDeepLinkUrls({
      canonicalUrl: 'https://aff.mekongmind.com/en/pricing', isVi: false, contextSnippet: 'Platform summary',
    });
    expect(deepLinks.chatgpt).toContain('https://chatgpt.com/?q=');
    expect(deepLinks.claude).toContain('https://claude.ai/new?q=');
    expect(deepLinks.perplexity).toContain('https://www.perplexity.ai/search?q=');
    expect(decodeURIComponent(deepLinks.chatgpt)).toContain('1-Key $10 FAL_KEY');
  });

  it('resolves public paths, redacts secrets, and negotiates Accept: text/markdown safely', () => {
    expect(resolveAeoPayloadFromPath('/en/pricing.md')).toMatchObject({ surface: 'pricing', locale: 'en' });
    expect(resolveAeoPayloadFromPath('/vi/ai-video/crypto.md')).toMatchObject({ surface: 'ai-video-niche', nicheSlug: 'crypto' });

    const clean = redactSecretsFromText('Key sk-proj-1234567890abcdefghijklmnop and user ceo@company.vn');
    expect(clean).toContain('[REDACTED_API_KEY]');
    expect(clean).toContain('[REDACTED_EMAIL]');
    expect(redactSecretsFromRecord({ openrouterApiKey: 'secret-value', safeMetric: '124 videos' })).toEqual({
      openrouterApiKey: '[REDACTED_BY_POLICY]', safeMetric: '124 videos',
    });

    const pubReq = new NextRequest('https://sophia-ai-factory.minhlong-rice.workers.dev/vi/pricing', {
      headers: { accept: 'text/markdown, text/html;q=0.8' },
    });
    expect(isAeoMarkdownNegotiatedRequest(pubReq)).toBe(true);
    expect(handleAeoMarkdownNegotiation(pubReq, new Headers(), 'nonce-123', false)?.headers.get('Vary')).toContain('Accept');

    const dashReq = new NextRequest('https://sophia-ai-factory.minhlong-rice.workers.dev/vi/dashboard', {
      headers: { accept: 'text/markdown' },
    });
    expect(isAeoMarkdownNegotiatedRequest(dashReq)).toBe(false);
  });
});
