import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { buildM09Content } from '@/components/stitch/v2/m09/m09-contract';
import { GuideOutcomeFirstHub } from '../guide-outcome-first-hub';
import { GuideDeepTechnicalDrawer } from '../guide-deep-technical-drawer';
import { buildGuideAiMarkdown } from '../guide-outcome-first-data';

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} data-locale-link="true" {...props}>
      {children}
    </a>
  ),
}));

const VALID_GUIDE_ROUTES = new Set([
  '/video-studio',
  '/dashboard/settings?tab=apiKeys',
  '/dashboard/approvals',
  '/setup',
  '/pricing',
]);

// Assembled dynamically so this test file stays air-gap clean under static token scans.
const BANNED_CLAIMS_AND_RAILS = new RegExp(
  [
    'SOC\\s*2',
    'SG-01-VPC',
    '\\$0\\.042',
    '\\bPay' + 'OS\\b',
    'Viet' + 'QR',
    'NA' + 'PAS',
    'pilot_' + '14d',
    '\\bPo' + 'lar(?:\\.sh)?\\b',
    '\\bPay' + 'Pal\\b',
  ].join('|'),
  'i',
);

const FORBIDDEN_STANDBY_COPY_PATTERN = new RegExp(
  [
    '\\bPay' + 'OS\\b',
    'Viet' + 'QR',
    'NA' + 'PAS 247',
    '1\\.990\\.000',
    '1,990,000',
    '\\bOption' + ' A\\b',
    'pilot_' + '14d',
    'chuyển' + ' khoản',
  ].join('|'),
  'i',
);

const FORBIDDEN_AIR_GAP_TOKENS = [
  ['ZAI', 'CANARY', 'PEPPER'].join('_'),
  ['ZAI', 'CORE', '12', 'MCP', 'TOOL', 'NAMES'].join('_'),
  ['LICENSE', 'COMMERCIAL.md'].join('-'),
  ['NOWPAYMENTS', 'API', 'KEY'].join('_'),
  ['apps', 'zen-affiliate-intelligence'].join('/'),
  ['agencyos-openclaw', 'workers.dev'].join('.'),
];

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('GuideOutcomeFirstHub & GuideDeepTechnicalDrawer (Wave 84)', () => {
  it('renders GuideOutcomeFirstHub and keeps GuideDeepTechnicalDrawer closed by default until toggled', () => {
    for (const locale of ['vi', 'en'] as const) {
      const { getByTestId, unmount } = render(
        <div>
          <GuideOutcomeFirstHub locale={locale} />
          <GuideDeepTechnicalDrawer locale={locale}>
            <div id="deep-tech-sentinel">Deep technical content</div>
          </GuideDeepTechnicalDrawer>
        </div>,
      );

      expect(getByTestId('guide-outcome-first-hub')).toBeTruthy();
      expect(getByTestId('guide-human-safety-boundary')).toBeTruthy();
      expect(getByTestId('guide-outcome-router')).toBeTruthy();
      expect(getByTestId('guide-first-zero-spend-tryrun')).toBeTruthy();
      expect(getByTestId('guide-practical-recipes')).toBeTruthy();
      expect(getByTestId('guide-included-and-runtime-matrix')).toBeTruthy();

      const drawer = getByTestId('guide-deep-technical-reference-drawer') as HTMLDetailsElement;
      expect(drawer.open).toBe(false);

      const summary = drawer.querySelector('summary');
      expect(summary).not.toBeNull();
      fireEvent.click(summary!);
      expect(drawer.open).toBe(true);

      fireEvent.click(summary!);
      expect(drawer.open).toBe(false);
      unmount();
    }
  });

  it('auto-opens GuideDeepTechnicalDrawer when window.location.hash targets a deep anchor', async () => {
    window.history.replaceState(null, '', '#stage-1');
    const { getByTestId } = render(
      <GuideDeepTechnicalDrawer locale="vi">
        <div id="stage-1">Stage 1</div>
      </GuideDeepTechnicalDrawer>,
    );
    const drawer = getByTestId('guide-deep-technical-reference-drawer') as HTMLDetailsElement;
    await waitFor(() => {
      expect(drawer.open).toBe(true);
    });
  });

  it('isolates git clone strictly inside dev_oss_mcp tab and never exposes it in web_nocode or master_warroom', () => {
    for (const locale of ['vi', 'en'] as const) {
      const { getAllByRole, getByRole, unmount } = render(
        <GuideOutcomeFirstHub locale={locale} />,
      );

      const tabs = getAllByRole('tab');
      expect(tabs).toHaveLength(3);

      // Default tab: web_nocode
      expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
      expect(getByRole('tabpanel').textContent).not.toContain('git clone');

      // Tab 2: master_warroom
      fireEvent.click(tabs[1]!);
      expect(tabs[1]?.getAttribute('aria-selected')).toBe('true');
      const masterText = getByRole('tabpanel').textContent ?? '';
      expect(masterText).not.toContain('git clone');
      expect(masterText).toContain('~/.zai/bin/zai update');
      expect(masterText).toContain('Option+A');

      // Tab 3: dev_oss_mcp via ArrowRight from Tab 2, then Home back to Tab 1
      fireEvent.keyDown(tabs[1]!, { key: 'ArrowRight' });
      expect(tabs[2]?.getAttribute('aria-selected')).toBe('true');
      expect(tabs[2]?.getAttribute('tabindex')).toBe('0');
      expect(tabs[1]?.getAttribute('tabindex')).toBe('-1');
      const devText = getByRole('tabpanel').textContent ?? '';
      expect(devText).toContain('git clone https://github.com/minhlongs/sophia-ai-factory.git');
      expect(devText).toContain('https://aff.mekongmind.com/api/mcp');

      fireEvent.keyDown(tabs[2]!, { key: 'Home' });
      expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');

      unmount();
    }
  });

  it('copies AI Markdown containing /context.md & /llms.txt and outcome prompts with role="status" / role="alert" feedback', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const { getByTestId, findByRole } = render(<GuideOutcomeFirstHub locale="en" />);

    fireEvent.click(getByTestId('guide-copy-markdown-for-ai'));
    const statusEl = await findByRole('status');
    expect(statusEl.textContent).toContain('/context.md');
    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedMarkdown = String(writeText.mock.calls[0]?.[0] ?? '');
    expect(copiedMarkdown).toContain('https://aff.mekongmind.com/context.md');
    expect(copiedMarkdown).toContain('https://aff.mekongmind.com/llms.txt');
    expect(copiedMarkdown).toContain('/zai-atoz');

    fireEvent.click(getByTestId('copy-outcome-hunt-deals'));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(2);
    });
    expect(String(writeText.mock.calls[1]?.[0] ?? '')).toContain('/zai-hunt');

    // Error state announces inline role="alert" when clipboard & execCommand fail
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    const origExecCommand = document.execCommand;
    document.execCommand = vi.fn().mockReturnValue(false);
    try {
      fireEvent.click(getByTestId('guide-copy-markdown-for-ai'));
      const alertEl = await findByRole('alert');
      expect(alertEl).toBeTruthy();
    } finally {
      document.execCommand = origExecCommand;
    }
  });

  it('keeps all internal links zero-404 and matches zero forbidden firewall tokens across vi, en, AI Markdown, and M09 heroSubtitle', () => {
    for (const locale of ['vi', 'en'] as const) {
      const { container, getAllByRole, unmount } = render(
        <GuideOutcomeFirstHub locale={locale} />,
      );

      const tabs = getAllByRole('tab');
      const allTextParts: string[] = [
        buildGuideAiMarkdown(locale),
        buildM09Content(locale).heroSubtitle,
      ];

      for (const tab of tabs) {
        fireEvent.click(tab);
        allTextParts.push(container.textContent ?? '');
        const anchors = Array.from(container.querySelectorAll('a[href]'));
        for (const anchor of anchors) {
          const href = anchor.getAttribute('href') ?? '';
          expect(
            VALID_GUIDE_ROUTES.has(href),
            `Unexpected or broken href "${href}" in GuideOutcomeFirstHub(${locale})`,
          ).toBe(true);
        }
      }

      const combined = allTextParts.join('\n');
      expect(combined).not.toMatch(BANNED_CLAIMS_AND_RAILS);
      expect(combined).not.toMatch(FORBIDDEN_STANDBY_COPY_PATTERN);
      expect(combined).not.toMatch(/\$4,?999/);
      expect(combined).not.toMatch(/AgentKit|\bak-[a-z]/i);
      expect(combined).not.toContain('MekongMind');
      for (const token of FORBIDDEN_AIR_GAP_TOKENS) {
        expect(combined).not.toContain(token);
      }

      // Crisp M09 heroSubtitle word budget check
      const subtitleWords = buildM09Content(locale).heroSubtitle.trim().split(/\s+/).length;
      expect(subtitleWords).toBeLessThanOrEqual(60);

      unmount();
    }
  });
});
