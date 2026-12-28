import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { GuideQuickstart2026 } from '../guide-quickstart-2026';
import { GuideZaiRadarStrip } from '../guide-zai-radar-strip';
import { GuideWaveScenariosPanel } from '../guide-wave-scenarios-panel';
import { WAVE_OPERATOR_SCENARIOS } from '../guide-wave-operator-scenarios';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={href} data-locale-link="true" className={className}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  cleanup();
});

const BANNED_TOKENS = [
  'RESEND_API_KEY',
  'Edge-TTS',
  's3://sophia-videos',
  'sophia.agencyos.network',
  'VietQR',
  'NAPAS 247',
  'pilot_14d',
  'gmail.com',
  'PayOS',
  'Polar.sh',
  'PayPal',
  'SOC 2',
  'SG-01-VPC',
  '$0.042',
] as const;

describe('Wave-24C Guide Strips & Scenario F (Claude Code Director x ZAi Marketing Kit)', () => {
  it.each(['vi', 'en'] as const)(
    'upgrades GuideQuickstart2026 Step 02 to ZAi Safety Shield v3 (95.5%) & Dual-Read GEO Hub (%s)',
    (locale) => {
      const { container } = render(<GuideQuickstart2026 locale={locale} />);
      const text = container.textContent ?? '';

      expect(text).toContain('ZAi Safety Shield v3');
      expect(text).toContain('95.5%');
      expect(text).toContain('2-Hop Cookie/ITP Guard');
      expect(text).toContain('24/7 Sentinel');
      expect(text).toContain('Dual-Read GEO Hub');
      expect(text).toContain('/[locale]/review/[slug]');
      expect(text).toContain('/compare/[slug]');
      expect(text).toContain('/best/[category]');
      expect(text).toContain('/deals/[niche]');
      expect(text).toContain('/md');
      expect(text).toContain(locale === 'vi' ? 'không cần Shopify' : 'Zero Shopify Required');
      for (const banned of BANNED_TOKENS) {
        expect(text).not.toContain(banned);
      }
    },
  );

  it.each(['vi', 'en'] as const)(
    'upgrades GuideZaiRadarStrip master-workstation card with ZAi Safety Shield v3 & ZAi Marketing Kit Harness (%s)',
    (locale) => {
      const { container } = render(<GuideZaiRadarStrip locale={locale} />);
      const text = container.textContent ?? '';

      expect(screen.getByTestId('guide-zai-radar-strip')).toBeDefined();
      expect(text).toContain('ZAi Safety Shield v3 (95.5%)');
      expect(text).toContain('ZAi Marketing Kit Harness');
      expect(text).toContain(String(PUBLIC_PRODUCT_TRUTH.counts.zaiCliTopCommands));
      expect(text).toContain(String(PUBLIC_PRODUCT_TRUTH.counts.dualTotalMcpTools));
      expect(text).toContain(String(PUBLIC_PRODUCT_TRUTH.counts.zaiLocalMcpTools));
      expect(text).toContain(String(PUBLIC_PRODUCT_TRUTH.counts.sophiaCloudMcpTools));
      expect(text).toContain('12-Core');
      expect(text).toContain('MCP');
      expect(text).toContain('authoredCreativeOverrides');
      expect(text).toContain('Exit-7');
      expect(text).toContain('127.0.0.1:4310');
      expect(text).not.toContain('apps/zen-affiliate-intelligence');
      for (const banned of BANNED_TOKENS) {
        expect(text).not.toContain(banned);
      }
    },
  );

  it.each(['vi', 'en'] as const)(
    'renders Scenario F (scenario-f-claude-director-mkt-geo) with 4 concrete steps, exact settings, and zero banned claims (%s)',
    (locale) => {
      const scenarioF = WAVE_OPERATOR_SCENARIOS.find(
        (item) => item.id === 'scenario-f-claude-director-mkt-geo',
      );
      expect(scenarioF).toBeDefined();
      expect(scenarioF?.code).toBe('F');
      expect(scenarioF?.steps).toHaveLength(4);
      expect(scenarioF?.exactSettings).toHaveLength(4);

      render(<GuideWaveScenariosPanel locale={locale} />);

      const tabF = screen.getByTestId('wave-scenario-tab-scenario-f-claude-director-mkt-geo');
      fireEvent.click(tabF);
      expect(tabF.getAttribute('aria-selected')).toBe('true');

      const panelF = screen.getByTestId('wave-scenario-panel-scenario-f-claude-director-mkt-geo');
      const text = panelF.textContent ?? '';

      // 4 concrete Director Mode x ZAi Marketing Kit commands & outcomes
      expect(text).toContain('zai sentinel sweep --json');
      expect(text).toContain('zai mkt competitor');
      expect(text).toContain('zai mkt brand');
      expect(text).toContain('zai mkt copy');
      expect(text).toContain('Grade A (90+/100)');
      expect(text).toContain('zai mkt ab-test');
      expect(text).toContain('zai mkt seo');
      expect(text).toContain('zai mkt campaign create');
      expect(text).toContain('ready_for_review');
      expect(text).toContain('zai approve --type campaign --id <id> --by operator --ref MKT-LAUNCH');
      expect(text).toContain('zai mkt push-sophia');
      expect(text).toContain('authoredCreativeOverrides');
      expect(text).toContain('HyperFrames 60fps');
      expect(text).toContain('3-Hook UCB1 MAB');
      expect(text).toContain('zai mkt analytics --campaign <id> --pull-sophia');

      // Exact settings table
      expect(text).toContain('safety_shield_ceiling');
      expect(text).toContain('95.5% (2-hop + ITP 7d)');
      expect(text).toContain('creative_source');
      expect(text).toContain('claude_code_director_override');
      expect(text).toContain('secret_injection');
      expect(text).toContain('${secret:SOPHIA_RAAS_API_KEY}');
      expect(text).toContain('approval_boundary');
      expect(text).toContain('Exit-7 terminal_human_only');

      // Zero banned tokens
      for (const banned of BANNED_TOKENS) {
        expect(text).not.toContain(banned);
      }

      // Live non-prefixed CTAs
      const hrefs = Array.from(panelF.querySelectorAll('a[href]')).map((a) =>
        a.getAttribute('href'),
      );
      expect(hrefs).toEqual(['/video-studio', '/dashboard/docs/runbooks']);
    },
  );
});
