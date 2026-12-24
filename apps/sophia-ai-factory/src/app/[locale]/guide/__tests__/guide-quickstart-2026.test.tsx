import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { GuideQuickstart2026 } from '../guide-quickstart-2026';

vi.mock('@/navigation', () => ({
  Link: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

const DIRECT_BRAND_SAAS_STACKS = [
  'FirstPromoter',
  'Rewardful',
  'Tolt',
  'PromoteKit',
  'LemonSqueezy',
  'Paddle',
  'Tapfiliate',
  'Reditus',
  'Cello',
  'LinkMink',
  'LeadDyno',
  'PostAffiliatePro',
  'Everflow',
  'Refersion',
  'Tune',
] as const;

describe('GuideQuickstart2026 (Wave-9/10/11 Global-Standard Operator Hub)', () => {
  it.each(['vi', 'en'] as const)(
    'renders 1-Key FAL_KEY + Failover, ZAi v2 (6 Direct-Brand SaaS stacks), 4-Tab Cockpit, 12 Languages, <4KB Bridge, 5-Gate Viral & S2S endpoints (%s)',
    (locale) => {
      const { container } = render(<GuideQuickstart2026 locale={locale} />);
      const text = container.textContent ?? '';

      expect(screen.getByTestId('guide-quickstart-2026')).toBeDefined();
      expect(screen.getByTestId('guide-onekey-fal-buying-strip')).toBeDefined();
      expect(screen.getByTestId('guide-zai-radar-strip')).toBeDefined();
      expect(screen.getByTestId('guide-pure-data-byok-strip')).toBeDefined();
      expect(screen.getByTestId('guide-s2s-preflight-strip')).toBeDefined();

      // 1-Key $10 FAL_KEY Unified Stack + Multi-Cloud Failover
      expect(text).toContain('fal.ai/dashboard/billing');
      expect(text).toContain('fal.ai/dashboard/keys');
      expect(text).toContain('Auto-Topup');
      expect(text).toContain('fal-ai/any-llm');
      expect(text).toContain('RTK');
      expect(text).toContain('Kling AI Avatar v2');
      expect(text).toContain('$0.0562');
      expect(text).toContain('OmniHuman v2');
      expect(text).toContain('$0.105');
      expect(text).toContain('MiniMax Speech-02 Turbo');
      expect(text).toContain('$0.06/1k');
      expect(text).toContain('fal-ai/wizper');
      expect(text).toContain('fal-ai/ffmpeg-api');
      expect(text).toContain('WaveSpeed');
      expect(text).toContain('Replicate');
      expect(text).toContain('TopView.ai');
      expect(text).toContain('$0.32–$0.45');

      // ZAi Global SaaS Deal Radar v2 (6 Direct-Brand SaaS Stacks + Auto-Tier Capital Ladder + V_BE)
      expect(text).toContain('Zen Affiliate Intelligence (ZAi)');
      for (const stack of DIRECT_BRAND_SAAS_STACKS) {
        expect(text, `Missing ZAi v2 direct-brand stack: ${stack}`).toContain(stack);
      }
      expect(text).toContain('cdn.firstpromoter.com/fpr.js');
      expect(text).toContain('Bear/Base/Bull');
      expect(text).toContain('Dismiss/Undo');
      expect(text).toContain('V_BE');
      expect(text).toContain('Tier 0');
      expect(text).toContain('Tier 1');
      expect(text).toContain('Tier 2');
      expect(text).toContain('$0.28');
      expect(text).toContain('$0.65');
      expect(text).toContain('$0.12–$0.19');
      expect(text).toContain('$0.45–$0.68');
      expect(text).toContain('60/40');
      expect(text).toContain('PinnedCommentCopyCard');
      expect(text).toContain('127.0.0.1:4310');

      // 4-Tab Unified /video-studio Cockpit + 12 Languages + Auto-Clipper + 3-in-1 Multi-Hook
      expect(text).toContain('4-Tab');
      expect(text).toContain('Tab 1');
      expect(text).toContain('Tab 2');
      expect(text).toContain('Tab 3');
      expect(text).toContain('Tab 4');
      expect(text).toContain('vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar');
      expect(text).toContain('tracking_clicks.country');
      expect(text).toContain('language_boost');
      expect(text).toContain('Split-Screen 60/40');
      expect(text).toContain('1080×1152');
      expect(text).toContain('1080×768');
      expect(text).toContain('y=1152px');
      expect(text).toContain('Hysteresis');
      expect(text).toContain('Hard-Cut');
      expect(text).toContain('3-in-1 Multi-Hook');

      // Closed-Loop <4KB Micro-Bridge + 5-Gate Multi-Platform Viral Distribution + NOWPayments USDT
      expect(text).toContain('<4KB');
      expect(text).toContain('Coupon-Lock Micro-Bridge');
      expect(text).toContain('persona_hook_vault');
      expect(text).toContain('is_aigc: true');
      expect(text).toContain('containsSyntheticMedia: true');
      expect(text).toContain('share_to_feed: true');
      expect(text).toContain('+32m/+64m');
      expect(text).toContain('80/100');
      expect(text).toContain('0.3s');
      expect(text).toContain('Apache-2.0 BYOC');
      expect(text).not.toContain('NOWPayments');

      // Pure-Data Zero-COGS BYOK lifecycle
      expect(text).toContain('v3.fal.media');
      expect(text).toContain('Cloudflare R2');
      expect(text).toContain('Postiz');
      expect(text).toContain('Custom Webhook');
      expect(text).toMatch(/10[.,]000/);

      // Optional BYOK overrides
      expect(text).toContain('OpenRouter');
      expect(text).toContain('Anthropic');
      expect(text).toContain('ElevenLabs');
      expect(text).toContain('HeyGen');
      expect(text).toContain('fal.ai');
      expect(text).toContain('Veo 3.1');
      expect(text).toContain('/video-studio');

      // Unit economics & GEO Hub
      expect(text).toContain('$0.45');
      expect(text).toContain('$2.00');
      expect(text).toContain('/c/[slug]');
      expect(text).toContain('/api/track/[id]?cid=...');

      // Copy-paste Direct-Brand S2S postback endpoints
      for (const endpoint of [
        '/api/postback/rewardful',
        '/api/postback/dub',
        '/api/postback/firstpromoter',
        '/api/postback/tolt',
        '/api/postback/binance',
        '/api/postback/bybit',
      ]) {
        expect(text).toContain(endpoint);
      }

      // Routes point to real 2026 surfaces
      const links = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
      expect(links).toContain('/video-studio');
      expect(links).toContain('/dashboard/settings?tab=apiKeys');
      expect(links).toContain('/dashboard/settings?tab=storage');
      expect(links).toContain('/dashboard/settings?tab=connections');
      expect(links).toContain('/dashboard/approvals');
      expect(links).toContain('/dashboard/docs/runbooks');
      expect(links).not.toContain('/dashboard/personas');

      // Regression guard: zero stale 3-tab claims, zero VN payment rails, zero banned claims
      for (const forbidden of [
        '3-Tab',
        '3 Tab',
        'PayOS',
        'VietQR',
        'NAPAS',
        'pilot_14d',
        'Polar.sh',
        'PayPal',
        'SOC 2',
        'SG-01-VPC',
        '$0.042',
        'Nhập 1 API Key OpenRouter duy nhất',
        'One OpenRouter key powers both',
        '0đ phí render',
        '$0 render fee',
      ]) {
        expect(text, `Forbidden stale/banned string found: ${forbidden}`).not.toContain(forbidden);
      }

      // Bilingual isolation guard: English locale must not leak Vietnamese BYOK labels or phrases
      if (locale === 'en') {
        expect(text).not.toContain('(Tùy chọn)');
        expect(text).not.toContain('· Bắt buộc)');
        expect(text).not.toContain('Miếu Toán');
      }
    },
  );
});
