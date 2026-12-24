import { describe, it, expect } from 'vitest';
import {
  CURATED_SAAS_DIRECTORY,
  DIRECT_BRAND_PLATFORMS,
  filterCuratedSaasDirectory,
  getCuratedSaasProgramById,
  getCuratedSaasProgramBySlug,
  isIntermediaryNetwork,
  searchCuratedSaasDirectory,
} from '../../offers/curated-saas-directory';
import {
  buildBridgeDestinationUrl,
  sanitizeCreatorRefCode,
} from '../../bridge/bridge-page-builder';
import {
  buildBestCategoryJsonLd,
  buildBestCategoryMarkdown,
  buildComparisonJsonLd,
  buildComparisonMarkdown,
  buildDealsNicheJsonLd,
  buildDealsNicheMarkdown,
  buildReviewJsonLd,
  buildReviewMarkdown,
  resolveCreatorOutboundCta,
  resolveGeoBestCategoryPage,
  resolveGeoComparisonPage,
  resolveGeoDealsNichePage,
  resolveGeoReviewPage,
  sanitizeTrackCode,
  serializeJsonLdSafe,
} from '../index';

describe('Direct-Brand-Only SaaS Directory compliance', () => {
  it('contains zero intermediary networks (partnerstack / impact) and maintains 19 verified entries', () => {
    expect(CURATED_SAAS_DIRECTORY).toHaveLength(19);
    const allowed = new Set<string>(DIRECT_BRAND_PLATFORMS);

    for (const item of CURATED_SAAS_DIRECTORY) {
      expect(isIntermediaryNetwork(item.network)).toBe(false);
      expect(allowed.has(item.directPlatform)).toBe(true);
      expect(item.evidenceDigestSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(item.verifiedStartingPriceUsd).toBeGreaterThan(0);
      expect(item.officialUrl.startsWith('https://')).toBe(true);
      expect(item.partnerSignupUrl.startsWith('https://')).toBe(true);
    }

    const requiredSlugs = [
      'opusclip',
      'elevenlabs',
      'heygen',
      'make',
      'apollo',
      'descript',
      'synthesia',
      'murf',
      'cursor',
      'linear',
    ];
    for (const slug of requiredSlugs) {
      expect(getCuratedSaasProgramBySlug(slug)).toBeDefined();
    }

    expect(filterCuratedSaasDirectory({ network: 'partnerstack' })).toHaveLength(0);
    expect(filterCuratedSaasDirectory({ network: 'impact' })).toHaveLength(0);
  });
});

describe('Programmatic GEO Affiliate Hub Compilers (VI + EN)', () => {
  it('compiles review pages in vi and en with modeled scenarios and zero ref=sophia', () => {
    const viModel = resolveGeoReviewPage('opusclip', { locale: 'vi' });
    const enModel = resolveGeoReviewPage('elevenlabs', { locale: 'en' });

    expect(viModel.brandName).toBe('OpusClip');
    expect(viModel.heading).toContain('OpusClip');
    expect(viModel.disclosureTag).toBe('#ad');
    expect(viModel.modeledScenarios.map((s) => s.label)).toEqual(['Bear', 'Base', 'Bull']);
    expect(viModel.modeledScenarios.every((s) => s.modeledEstimate)).toBe(true);
    expect(viModel.cta.href).toBe('https://www.opus.pro');
    expect(viModel.cta.href).not.toContain('ref=sophia');
    expect(viModel.cta.creatorBindingHint).toContain('zai handoff push-sophia');

    expect(enModel.brandName).toBe('ElevenLabs');
    expect(enModel.heading).toContain('ElevenLabs Review');
    expect(enModel.cta.rel).toContain('nofollow');
    expect(enModel.cta.rel).toContain('sponsored');
  });

  it('compiles legacy curated comparisons and Direct-Brand SaaS pairs without crypto fallback', () => {
    const curated = resolveGeoComparisonPage('sophia-vs-heygen-saas', { locale: 'vi' });
    expect(curated.isCurated).toBe(true);
    expect(curated.tldr).not.toBeNull();
    expect(curated.heading).toContain('Sophia AI Factory vs HeyGen SaaS');

    const pair = resolveGeoComparisonPage('heygen-vs-synthesia', { locale: 'en' });
    expect(pair.isCurated).toBe(false);
    expect(pair.heading).toBe('HeyGen vs Synthesia');
    expect(pair.left?.name).toBe('HeyGen');
    expect(pair.right?.name).toBe('Synthesia');

    const fallback = resolveGeoComparisonPage('!!!', { locale: 'en' });
    expect(fallback.heading).toBe('OpusClip vs HeyGen');
    expect(fallback.heading.toLowerCase()).not.toContain('bybit');
    expect(fallback.heading.toLowerCase()).not.toContain('okx');
  });

  it('compiles best-category and deals-niche pages in vi and en', () => {
    const bestVi = resolveGeoBestCategoryPage('ai-video-tools', { locale: 'vi' });
    const bestEn = resolveGeoBestCategoryPage('automation-tools', { locale: 'en' });
    expect(bestVi.entries.length).toBeGreaterThanOrEqual(4);
    expect(bestVi.entries[0]?.rank).toBe(1);
    expect(bestEn.entries.some((e) => e.slug === 'make')).toBe(true);

    const dealsVi = resolveGeoDealsNichePage('ai-video', { locale: 'vi' });
    const dealsEn = resolveGeoDealsNichePage('b2b-saas', { locale: 'en' });
    expect(dealsVi.deals.length).toBeGreaterThanOrEqual(4);
    expect(dealsEn.deals.some((d) => d.slug === 'apollo')).toBe(true);
  });
});

describe('Creator Attribution, High-Intent Direct Bypass & Bridge Fix', () => {
  it('routes valid 8-char Base62 ?track= codes to /api/track/[id] and rejects injections', () => {
    expect(sanitizeTrackCode('Ab12Cd34')).toBe('Ab12Cd34');
    expect(sanitizeTrackCode('../etc/passwd')).toBeNull();
    expect(sanitizeTrackCode('Ab12Cd34;drop')).toBeNull();
    expect(sanitizeTrackCode('short')).toBeNull();

    const tracked = resolveCreatorOutboundCta({
      brandName: 'OpusClip',
      officialUrl: 'https://www.opus.pro',
      locale: 'en',
      directHighIntentAllowed: true,
      trackCode: 'Ab12Cd34',
    });
    expect(tracked.href).toBe('/api/track/Ab12Cd34');
    expect(tracked.mode).toBe('creator_tracked');

    const directBypass = resolveCreatorOutboundCta({
      brandName: 'OpusClip',
      officialUrl: 'https://www.opus.pro',
      locale: 'en',
      directHighIntentAllowed: true,
      trackCode: 'Ab12Cd34',
      highIntentDirect: true,
      creatorAffiliateCodeBound: true,
    });
    expect(directBypass.href).toBe('/api/track/Ab12Cd34?intent=direct');
    expect(directBypass.mode).toBe('creator_direct_bypass');

    const disallowedDirect = resolveCreatorOutboundCta({
      brandName: 'Synthesia',
      officialUrl: 'https://www.synthesia.io',
      locale: 'en',
      directHighIntentAllowed: false,
      trackCode: 'Ab12Cd34',
      highIntentDirect: true,
      creatorAffiliateCodeBound: true,
    });
    expect(disallowedDirect.href).toBe('/api/track/Ab12Cd34');
    expect(disallowedDirect.directBypassActive).toBe(false);

    const injected = resolveCreatorOutboundCta({
      brandName: 'OpusClip',
      officialUrl: 'https://www.opus.pro',
      locale: 'en',
      directHighIntentAllowed: true,
      trackCode: '<script>alert(1)</script>',
    });
    expect(injected.href).toBe('https://www.opus.pro');
    expect(injected.mode).toBe('public_preview');
  });

  it('prevents ref=sophia attribution hijacking on Bridge destination URLs', () => {
    expect(sanitizeCreatorRefCode('alex_creator_99')).toBe('alex_creator_99');
    expect(sanitizeCreatorRefCode('sophia')).toBeNull();
    expect(sanitizeCreatorRefCode('SOPHIA_PARTNER')).toBeNull();
    expect(sanitizeCreatorRefCode('<script>')).toBeNull();

    const noRefUrl = buildBridgeDestinationUrl('https://partner.example.com/offer', 'clk-1');
    expect(noRefUrl).toBe('https://partner.example.com/offer?sub_id=clk-1');
    expect(noRefUrl).not.toContain('ref=sophia');

    const rejectedSophiaUrl = buildBridgeDestinationUrl(
      'https://partner.example.com/offer',
      'clk-2',
      'sophia',
    );
    expect(rejectedSophiaUrl).toBe('https://partner.example.com/offer?sub_id=clk-2');

    const creatorUrl = buildBridgeDestinationUrl(
      'https://partner.example.com/offer?utm=shorts',
      'clk-3',
      'alexnguyen',
    );
    expect(creatorUrl).toBe(
      'https://partner.example.com/offer?utm=shorts&ref=alexnguyen&sub_id=clk-3',
    );
  });
});

describe('JSON-LD XSS escaping & Markdown companion output', () => {
  it('escapes < as \\u003c in serialized JSON-LD to block </script> XSS', () => {
    const serialized = serializeJsonLdSafe({
      '@context': 'https://schema.org',
      name: '</script><script>alert(1)</script>',
    });
    expect(serialized).not.toContain('<');
    expect(serialized).toContain('\\u003c/script>');
  });

  it('emits valid JSON-LD graphs and Markdown companions with #ad disclosure and SHA-256 digest', () => {
    const review = resolveGeoReviewPage('opusclip', { locale: 'en', trackCode: 'Xy89Za01' });
    const compare = resolveGeoComparisonPage('opusclip-vs-descript', { locale: 'en' });
    const best = resolveGeoBestCategoryPage('ai-video-tools', { locale: 'en' });
    const deals = resolveGeoDealsNichePage('creator-tools', { locale: 'en' });

    expect(buildReviewJsonLd(review)['@context']).toBe('https://schema.org');
    expect(buildComparisonJsonLd(compare)['@context']).toBe('https://schema.org');
    expect(buildBestCategoryJsonLd(best)['@context']).toBe('https://schema.org');
    expect(buildDealsNicheJsonLd(deals)['@context']).toBe('https://schema.org');

    const reviewMd = buildReviewMarkdown(review, 'https://aff.mekongmind.com');
    expect(reviewMd).toContain('#ad');
    expect(reviewMd).toContain(review.evidenceDigestSha256);
    expect(reviewMd).toContain('https://aff.mekongmind.com/api/track/Xy89Za01');
    expect(reviewMd).not.toContain('ref=sophia');

    const compareMd = buildComparisonMarkdown(compare, 'https://aff.mekongmind.com');
    expect(compareMd).toContain('#ad');
    expect(compareMd).toContain('OpusClip vs Descript');

    const bestMd = buildBestCategoryMarkdown(best, 'https://aff.mekongmind.com');
    expect(bestMd).toContain('#ad');
    expect(bestMd).toContain('| Rank | Tool |');

    const dealsMd = buildDealsNicheMarkdown(deals, 'https://aff.mekongmind.com');
    expect(dealsMd).toContain('#ad');
    expect(dealsMd).toContain('| Brand | Starting Price |');
  });

  it('never synthesizes external .com URLs or fake SHA-256 hashes for unknown slugs and deduplicates self-comparisons', () => {
    const unknownReview = resolveGeoReviewPage('evil-attacker-domain', { locale: 'en' });
    expect(unknownReview.officialUrl).toBe('/best/ai-video-tools');
    expect(unknownReview.cta.href).not.toContain('evil-attacker-domain.com');
    expect(unknownReview.startingPriceUsd).toBe(0);
    expect(unknownReview.evidenceDigestSha256).toBe('unverified-pending-audit');

    const selfCompare = resolveGeoComparisonPage('heygen-vs-heygen', { locale: 'en' });
    expect(selfCompare.left?.slug).toBe('heygen');
    expect(selfCompare.right?.slug).toBe('synthesia');
  });

  it('covers all directory filters, niche mappings, Vietnamese attribution modes, and category/deal fallbacks', () => {
    expect(filterCuratedSaasDirectory({ directPlatform: 'tolt' }).length).toBeGreaterThanOrEqual(2);
    expect(filterCuratedSaasDirectory({ directHighIntentOnly: true }).length).toBeGreaterThanOrEqual(10);
    expect(searchCuratedSaasDirectory('avatar').some((p) => p.slug === 'heygen')).toBe(true);
    expect(getCuratedSaasProgramById('dub-partners')?.slug).toBe('dub');
    expect(getCuratedSaasProgramBySlug('   ')).toBeUndefined();

    // Exercise every niche -> category/deals mapping in resolveGeoReviewPage
    for (const slug of ['make', 'apollo', 'cursor', 'beehiiv', 'notion', 'dub']) {
      const review = resolveGeoReviewPage(slug, { locale: 'vi' });
      expect(review.relatedCategorySlug.length).toBeGreaterThan(0);
      expect(review.relatedDealsSlug.length).toBeGreaterThan(0);
    }

    // Exercise Vietnamese attribution modes (tracked, direct bypass, public preview)
    const viTracked = resolveCreatorOutboundCta({
      brandName: 'OpusClip',
      officialUrl: 'https://www.opus.pro',
      locale: 'vi',
      directHighIntentAllowed: true,
      d1TrackingLinkId: 'Ab12Cd34',
    });
    expect(viTracked.mode).toBe('creator_tracked');
    expect(viTracked.badgeText).toContain('creator');

    const viBypass = resolveCreatorOutboundCta({
      brandName: 'OpusClip',
      officialUrl: 'https://www.opus.pro',
      locale: 'vi',
      directHighIntentAllowed: true,
      trackCode: 'Ab12Cd34',
      highIntentDirect: true,
      creatorAffiliateCodeBound: true,
    });
    expect(viBypass.mode).toBe('creator_direct_bypass');
    expect(viBypass.badgeText).toContain('1-hop');

    // Exercise voice-ai-tools, creator-tools, dev-tools, and custom category/niche fallbacks in vi + en
    expect(resolveGeoBestCategoryPage('voice-ai-tools', { locale: 'vi' }).entries.length).toBeGreaterThanOrEqual(3);
    expect(resolveGeoBestCategoryPage('creator-tools', { locale: 'en' }).entries.length).toBeGreaterThanOrEqual(4);
    expect(resolveGeoBestCategoryPage('dev-tools', { locale: 'vi' }).entries.length).toBeGreaterThanOrEqual(2);
    expect(resolveGeoBestCategoryPage('custom-cat', { locale: 'vi' }).heading).toContain('Custom Cat');
    expect(resolveGeoDealsNichePage('custom-niche', { locale: 'vi' }).heading).toContain('Custom Niche');
  });
});
