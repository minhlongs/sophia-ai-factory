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

describe('GuideQuickstart2026 (4-Key BYOK & 8-Node Sun Tzu Factory)', () => {
  it.each(['vi', 'en'] as const)(
    'renders the 4-Key BYOK stack, Niche Studio, /c/[slug], Hybrid ~$0.45 economics, and S2S endpoints (%s)',
    (locale) => {
      const { container } = render(<GuideQuickstart2026 locale={locale} />);
      const text = container.textContent ?? '';

      expect(screen.getByTestId('guide-quickstart-2026')).toBeDefined();
      expect(screen.getByTestId('guide-pure-data-byok-strip')).toBeDefined();
      expect(screen.getByTestId('guide-s2s-preflight-strip')).toBeDefined();

      // Pure-Data Zero-COGS BYOK lifecycle
      expect(text).toContain('v3.fal.media');
      expect(text).toContain('Cloudflare R2');
      expect(text).toContain('Postiz');
      expect(text).toContain('Custom Webhook');
      expect(text).toMatch(/10[.,]000/);

      // 4-Key BYOK stack
      expect(text).toContain('OpenRouter');
      expect(text).toContain('ElevenLabs');
      expect(text).toContain('HeyGen');
      expect(text).toContain('fal.ai');

      // Unit economics & GEO Hub
      expect(text).toContain('$0.45');
      expect(text).toContain('$2.00');
      expect(text).toContain('/c/[slug]');
      expect(text).toContain('/api/track/[id]?cid=...');

      // Copy-paste S2S postback endpoints
      for (const endpoint of [
        '/api/postback/partnerstack',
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
      expect(links).toContain('/dashboard/settings');
      expect(links).toContain('/dashboard/settings/storage');
      expect(links).toContain('/dashboard/personas');
      expect(links).toContain('/dashboard/niche-studio');
      expect(links).toContain('/dashboard/approvals');
      expect(links).toContain('/dashboard/docs/runbooks');

      // Regression guard: false legacy single-key TTS & browser MP4 claims must never reappear
      expect(text).not.toContain('Nhập 1 API Key OpenRouter duy nhất');
      expect(text).not.toContain('One OpenRouter key powers both');
      expect(text).not.toContain('0đ phí render');
      expect(text).not.toContain('$0 render fee');
    },
  );
});
