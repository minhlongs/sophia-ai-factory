import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  GUIDE_BE_EXECUTION_GATES,
  GUIDE_PRERENDER_SCENARIOS,
  GUIDE_STUDIO_FIELD_CONTRACTS,
} from '@/seed/guide';
import { GuidePrerenderPlaybook } from '../guide-prerender-playbook';
import {
  FOUR_TAB_COCKPIT_ROWS,
  VIRAL_DISTRIBUTION_GATES,
  WAVE_OPERATOR_SCENARIOS,
} from '../guide-wave-operator-scenarios';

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

const APP_DIR = join(process.cwd(), 'src/app');

function collectAppRouteRegexes(dir: string, out: RegExp[] = []): RegExp[] {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      collectAppRouteRegexes(fullPath, out);
      continue;
    }
    if (entry !== 'page.tsx' && entry !== 'page.ts' && entry !== 'route.ts') continue;
    const relDir = relative(APP_DIR, dir);
    const segments = relDir
      .split('/')
      .filter((seg) => seg.length > 0 && seg !== '[locale]' && !(seg.startsWith('(') && seg.endsWith(')')));
    if (segments.some((seg) => seg.startsWith('[...'))) continue;

    const regexStr =
      '^' +
      (segments.length === 0
        ? '\\/'
        : segments
            .map((seg) =>
              seg.startsWith('[') && seg.endsWith(']')
                ? '\\/[^/]+'
                : `\\/${seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
            )
            .join('')) +
      '$';
    out.push(new RegExp(regexStr));
  }
  return out;
}

const VALID_ROUTE_REGEXES = collectAppRouteRegexes(APP_DIR);

function isValidAppHref(href: string): boolean {
  const [rawPath] = href.split(/[?#]/);
  return VALID_ROUTE_REGEXES.some((pattern) => pattern.test(rawPath || '/'));
}

afterEach(() => {
  cleanup();
});

describe('GuidePrerenderPlaybook (5 Seed Scenarios + 5 Wave A-E Playbooks, 4-Tab Cockpit, 5-Gate Viral, 14 Fields, 7 BE Gates)', () => {
  it.each(['vi', 'en'] as const)(
    'renders all 5 seed scenarios, 5 Wave A-E operator scenarios, 4-tab matrix, 5-gate viral checklist, 14 fields, 7 BE gates, >=44px targets, and zero-404 links (%s)',
    (locale) => {
      const { container } = render(<GuidePrerenderPlaybook locale={locale} />);

      expect(screen.getByTestId('guide-prerender-playbook')).toBeDefined();
      expect(screen.getByTestId('guide-wave-operator-scenarios')).toBeDefined();
      expect(screen.getByTestId('guide-four-tab-cockpit-matrix')).toBeDefined();
      expect(screen.getByTestId('guide-viral-distribution-gates')).toBeDefined();

      expect(GUIDE_PRERENDER_SCENARIOS).toHaveLength(5);
      expect(WAVE_OPERATOR_SCENARIOS).toHaveLength(6);
      expect(FOUR_TAB_COCKPIT_ROWS).toHaveLength(4);
      expect(VIRAL_DISTRIBUTION_GATES).toHaveLength(5);
      expect(GUIDE_STUDIO_FIELD_CONTRACTS).toHaveLength(14);
      expect(GUIDE_BE_EXECUTION_GATES).toHaveLength(7);

      const tabs = screen.getAllByRole('tab');
      expect(tabs).toHaveLength(11);

      // Walk all 5 seed pre-render scenario tabs
      for (const scenario of GUIDE_PRERENDER_SCENARIOS) {
        const tab = screen.getByTestId(`scenario-tab-${scenario.id}`);
        fireEvent.click(tab);

        expect(tab.getAttribute('aria-selected')).toBe('true');
        expect(tab.className).toContain('min-h-11');

        const panel = screen.getByTestId(`scenario-panel-${scenario.id}`);
        const panelText = panel.textContent ?? '';
        expect(panelText).toContain(scenario.title[locale]);
        expect(panelText).toContain(scenario.expectedOutput[locale]);

        const anchors = Array.from(panel.querySelectorAll('a[href]'));
        expect(anchors.length).toBeGreaterThanOrEqual(2);
        for (const anchor of anchors) {
          const href = anchor.getAttribute('href') ?? '';
          expect(href).not.toMatch(/^\/(?:vi|en)(?:\/|$)/);
          expect(isValidAppHref(href), `Broken href in ${scenario.id}: ${href}`).toBe(true);
          expect(anchor.className).toContain('min-h-11');
        }
      }

      // Walk all 5 Wave-9/10/11 Hand-Holding Operator Scenarios (A -> E)
      for (const scenario of WAVE_OPERATOR_SCENARIOS) {
        const tab = screen.getByTestId(`wave-scenario-tab-${scenario.id}`);
        fireEvent.click(tab);

        expect(tab.getAttribute('aria-selected')).toBe('true');
        expect(tab.className).toContain('min-h-11');

        const panel = screen.getByTestId(`wave-scenario-panel-${scenario.id}`);
        const panelText = panel.textContent ?? '';
        expect(panelText).toContain(scenario.title[locale]);
        expect(panelText).toContain(scenario.deliverable[locale]);

        const anchors = Array.from(panel.querySelectorAll('a[href]'));
        expect(anchors.length).toBeGreaterThanOrEqual(2);
        for (const anchor of anchors) {
          const href = anchor.getAttribute('href') ?? '';
          expect(href).not.toMatch(/^\/(?:vi|en)(?:\/|$)/);
          expect(isValidAppHref(href), `Broken href in ${scenario.id}: ${href}`).toBe(true);
          expect(anchor.className).toContain('min-h-11');
        }
      }

      // Verify 4-Tab Cockpit Matrix rows
      for (let i = 1; i <= 4; i += 1) {
        expect(screen.getByTestId(`guide-cockpit-tab-row-tab-${i}`)).toBeDefined();
      }
      const cockpitText = screen.getByTestId('guide-four-tab-cockpit-matrix').textContent ?? '';
      expect(cockpitText).toContain('Split-Screen 60/40');
      expect(cockpitText).toContain('1080×1152');
      expect(cockpitText).toContain('3-Regime Hysteresis');
      expect(cockpitText).toContain('HeyGen Quick Studio');

      // Verify 5-Gate Viral Distribution rows
      for (let gate = 1; gate <= 5; gate += 1) {
        expect(screen.getByTestId(`guide-viral-gate-row-${gate}`)).toBeDefined();
      }
      const viralText = screen.getByTestId('guide-viral-distribution-gates').textContent ?? '';
      expect(viralText).toContain('post_info.is_aigc: true');
      expect(viralText).toContain('containsSyntheticMedia: true');
      expect(viralText).toContain('share_to_feed: true');
      expect(viralText).toContain('+32m / +64m');
      expect(viralText).toContain('80/100');
      expect(viralText).toContain('0.3s');

      // Verify all 14 field contract rows render
      for (let i = 1; i <= 14; i += 1) {
        expect(screen.getByTestId(`guide-field-row-${i}`)).toBeDefined();
      }
      const fieldsText = screen.getByTestId('guide-studio-field-contracts').textContent ?? '';
      expect(fieldsText).toContain('MISSING_CREATOR_AFFILIATE_CODE');
      expect(fieldsText).toContain('VIETNAM_PROMOTIONAL_BAN');
      expect(fieldsText).toContain('MIEU_TOAN_RED_NO_GO');
      expect(fieldsText).toContain('BUDGET_CAP_EXCEEDED');
      expect(fieldsText).toContain('PERSONA_NICHE_MISMATCH');
      expect(fieldsText).toContain('saas_problem_agitation_solution');
      expect(fieldsText).toContain('fal_3key_economy');

      // Verify all 7 BE execution gate rows render
      for (let step = 1; step <= 7; step += 1) {
        expect(screen.getByTestId(`guide-gate-row-${step}`)).toBeDefined();
      }
      const gatesText = screen.getByTestId('guide-be-execution-gates').textContent ?? '';
      expect(gatesText).toContain('opc-gate1-readiness.ts');
      expect(gatesText).toContain('/api/campaign-approvals/tick');
      expect(gatesText).toContain('publish_skipped_no_channel');
      expect(gatesText).toContain('APPROVAL_INVALIDATED_BY_MUTATION');

      // Toggle all 4 collapsible reference tables and confirm state toggles cleanly
      const collapseButtons = Array.from(container.querySelectorAll('button[aria-expanded]'));
      expect(collapseButtons).toHaveLength(4);
      for (const btn of collapseButtons) {
        expect(btn.className).toContain('min-h-11');
        expect(btn.getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(btn);
        expect(btn.getAttribute('aria-expanded')).toBe('false');
        fireEvent.click(btn);
        expect(btn.getAttribute('aria-expanded')).toBe('true');
      }

      // Zero banned claims / VN payment rails across entire playbook
      const fullText = container.textContent ?? '';
      for (const banned of ['PayOS', 'VietQR', 'NAPAS', 'pilot_14d', 'Polar.sh', 'PayPal', 'SOC 2', 'SG-01-VPC', '$0.042']) {
        expect(fullText, `Banned claim leaked: ${banned}`).not.toContain(banned);
      }

      // Strict bilingual isolation guard: English locale must not leak Vietnamese phrases
      if (locale === 'en') {
        for (const leakedVi of [
          'Tình huống',
          'Kịch bản',
          'Bắt buộc',
          'Tùy chọn',
          'Để trống OK',
          'Thu gọn',
          'Từ điển',
          'Ma Trận',
          'Nạp Kèo',
          'Đăng ký & Lấy Link',
          'Bảng Tra Cứu',
        ]) {
          expect(fullText, `Vietnamese leaked into EN locale: ${leakedVi}`).not.toContain(leakedVi);
        }
      }
    },
  );
});
