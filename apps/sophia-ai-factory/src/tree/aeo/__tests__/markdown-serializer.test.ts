import { describe, expect, it } from 'vitest';
import { GLOBAL_VIDEO_LOCALES, SOPHIA_BASE_URL, VERIFIED_ISO_DATE } from '@/seed/aeo';
import {
  buildLlmsFullCorpusText,
  buildLlmsFullText,
  buildLlmsIndexText,
} from '@/tree/aeo/markdown-serializer';

describe('markdown-serializer canonical status, llmstxt.org structure & Wave-9/10/11 ground truth', () => {
  it('points System Status in /llms.txt index to /api/status.json instead of dead /vi/status', () => {
    const indexText = buildLlmsIndexText();

    expect(indexText).toContain(`- System Status: ${SOPHIA_BASE_URL}/api/status.json`);
    expect(indexText).not.toContain('/vi/status');
    expect(indexText).not.toContain('agencyos-openclaw.workers.dev');
  });

  it('follows llmstxt.org global standard (H1 + blockquote + H2 markdown links + architecture capsule)', () => {
    const indexText = buildLlmsIndexText();
    const lines = indexText.split('\n');

    expect(lines[0]).toBe('# Sophia AI Factory');
    expect(lines[2]?.startsWith('> ')).toBe(true);
    expect(indexText).toContain('## Architecture Capsule (Wave-9/10/11 Ground Truth)');
    expect(indexText).toContain('## Canonical Machine Endpoints');
    expect(indexText).toContain(`[Full Ground-Truth Corpus](${SOPHIA_BASE_URL}/llms-full.txt)`);
    expect(indexText).toContain(`[Agent Discovery Manifest](${SOPHIA_BASE_URL}/.well-known/agent.json)`);
    expect(indexText).toContain('1-Key $10 FAL_KEY');
    expect(indexText).toContain('ZAi Global SaaS Deal Radar v2');
    expect(indexText).toContain('4-Tab /[locale]/video-studio');
    expect(indexText).toContain('5-Gate Multi-Platform Viral Distribution Engine');
  });

  it('preserves canonical /api/status.json link and renders complete Wave-9/10/11 sections in /llms-full.txt', () => {
    const fullText = buildLlmsFullCorpusText();

    expect(buildLlmsFullText()).toBe(fullText);
    expect(fullText).toContain(`- System Status: ${SOPHIA_BASE_URL}/api/status.json`);
    expect(fullText).not.toContain('/vi/status');
    expect(fullText).not.toContain('agencyos-openclaw.workers.dev');

    expect(fullText).toContain('## 1. 1-Key $10 FAL_KEY & Auto-Tier Capital Ladder');
    expect(fullText).toContain('`$0.00` Flow GPU Probe -> `~$0.28` 4-Beat -> `~$0.65` Motion Pro');
    expect(fullText).toContain('`V_BE`');
    expect(fullText).toContain('## 2. ZAi Global SaaS Deal Radar v2');
    expect(fullText).toContain('6 Direct-Brand SaaS Infrastructures');
    expect(fullText).toContain('Brand Logos');
    expect(fullText).toContain('Dismiss/Undo');
    expect(fullText).toContain('## 3. 4-Tab Unified /[locale]/video-studio & 12 Native Buyer Languages');
    expect(fullText).toContain(GLOBAL_VIDEO_LOCALES.join(', '));
    expect(fullText).toContain('Split-Screen `60/40`');
    expect(fullText).toContain('`1.65x` Live Demo');
    expect(fullText).toContain('`1.85x` Spring Zoom');
    expect(fullText).toContain('5 Top-10 Global Conversion Archetypes');
    expect(fullText).toContain('Hysteresis `8%` Anti-Jitter');
    expect(fullText).toContain('`-38% to -55%`');
    expect(fullText).toContain('Optional HeyGen Quick Studio');
    expect(fullText).toContain('## 4. <4KB Edge Coupon-Lock Micro-Bridge & Closed-Loop Attribution');
    expect(fullText).toContain('/api/track/[id]');
    expect(fullText).toContain('>= 30 clicks / 0 sales');
    expect(fullText).toContain('## 5. 5-Gate Multi-Platform Viral Distribution Engine');
    expect(fullText).toContain('post_info.is_aigc: true');
    expect(fullText).toContain('containsSyntheticMedia: true');
    expect(fullText).toContain('share_to_feed: true');
    expect(fullText).toContain('`0–100` Readiness Gate');
    expect(fullText).toContain('`+32m/+64m`');
    expect(fullText).toContain('NOWPayments (USDT — TRC20, Polygon, Arbitrum) ONLY');
    expect(fullText).toContain(`*Last Verified: ${VERIFIED_ISO_DATE}*`);
  });

  it('exposes bilingual /md twins for the 2027 Q1 Top-6 Direct-Brand SaaS reviews and curated comparisons', () => {
    const indexText = buildLlmsIndexText();

    const flagshipReviewSlugs = [
      'cometly',
      'tweethunter',
      'submagic',
      'demio',
      'refgrow',
      'rewardful',
    ] as const;

    for (const slug of flagshipReviewSlugs) {
      expect(indexText).toContain(`${SOPHIA_BASE_URL}/en/review/${slug}/md`);
      expect(indexText).toContain(`${SOPHIA_BASE_URL}/vi/review/${slug}/md`);
    }

    for (const compareSlug of ['submagic-vs-opusclip', 'tweethunter-vs-typefully'] as const) {
      expect(indexText).toContain(`${SOPHIA_BASE_URL}/en/compare/${compareSlug}/md`);
      expect(indexText).toContain(`${SOPHIA_BASE_URL}/vi/compare/${compareSlug}/md`);
    }
  });

  it('publishes 1-sentence zero-spend Remote MCP & ZAi onboarding with anti-spoofing and Exit-7 guardrails', () => {
    const indexText = buildLlmsIndexText();
    const fullText = buildLlmsFullCorpusText();
    const sectionHeader = '## One-Sentence Agent & Remote MCP Onboarding (Zero-Spend Preflight)';

    for (const corpus of [indexText, fullText]) {
      expect(corpus).toContain(sectionHeader);
      expect(corpus).toContain(`${SOPHIA_BASE_URL}/api/mcp`);
      expect(corpus).toContain('Authorization: Bearer <YOUR_SOPHIA_API_KEY>');
      expect(corpus).toContain(`${SOPHIA_BASE_URL}/api/zai/skills`);
      expect(corpus).toContain('If-None-Match');
      expect(corpus).toContain(`${SOPHIA_BASE_URL}/api/zai/install`);
      expect(corpus).toContain('sophia-video-affiliate');
      expect(corpus).toContain('zai-local');
      expect(corpus).toContain('$0.00');
      expect(corpus).toContain('zai doctor --verify-runtime --json');
      expect(corpus).toContain('/zai-atoz');
      expect(corpus).toContain('1_long_3_short');
      expect(corpus).toContain('Exit-7');
      expect(corpus).toContain('NEVER send `SOPHIA_API_KEY` or `FAL_KEY`');
    }

    const sectionStart = indexText.indexOf(sectionHeader);
    const nextSectionStart = indexText.indexOf('\n## ', sectionStart + sectionHeader.length);
    const onboardingSection = indexText.slice(
      sectionStart,
      nextSectionStart === -1 ? indexText.length : nextSectionStart,
    );
    expect(onboardingSection).not.toMatch(/\/(?:admin|dashboard|setup)\b/i);
  });
});
