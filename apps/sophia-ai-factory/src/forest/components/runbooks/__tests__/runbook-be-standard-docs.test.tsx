/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MarkdownRenderer } from '@/forest/components/runbooks/reader/markdown-renderer';
import { RUNBOOK_CATALOG } from '@/tree/handover/runbook/catalog';

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} data-locale-link="true" {...rest}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('MarkdownRenderer — Standard BE Operator Docs Rendering', () => {
  it('renders Markdown tables as semantic <table>/<thead>/<tbody> without raw separator pipes', () => {
    const sample = [
      '| Field | Rule | Route |',
      '|---|---|---|',
      '| **Affiliate Code** | Never `sophia_partner` | `/video-studio` |',
      '| **Storage** | Free 10 GB R2 | `/dashboard/settings?tab=storage` |',
    ].join('\n');

    const { container } = render(<MarkdownRenderer content={sample} />);

    const table = container.querySelector('table');
    expect(table).not.toBeNull();

    const headers = Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent);
    expect(headers).toEqual(['Field', 'Rule', 'Route']);

    const bodyRows = container.querySelectorAll('tbody tr');
    expect(bodyRows.length).toBe(2);

    // Raw alignment separator row must never render as visible text
    expect(container.textContent).not.toContain('|---|');
    expect(container.textContent).not.toContain('**Affiliate Code**');

    // Bold, code, and clickable internal route links render inside table cells
    const strongs = Array.from(container.querySelectorAll('tbody strong')).map((s) => s.textContent);
    expect(strongs).toEqual(['Affiliate Code', 'Storage']);

    const hrefs = Array.from(container.querySelectorAll('tbody a[data-locale-link="true"]')).map(
      (a) => a.getAttribute('href'),
    );
    expect(hrefs).toEqual(['/video-studio', '/dashboard/settings?tab=storage']);
  });

  it('renders consecutive > lines as semantic <blockquote> callouts with inline bold & links', () => {
    const sample = [
      '> **Zero-Spend Safety:** Halts at `$0.00` before calling `fal.ai`.',
      '> Fix your code in `/video-studio` and retry.',
    ].join('\n');

    const { container } = render(<MarkdownRenderer content={sample} />);
    const blockquote = container.querySelector('blockquote');
    expect(blockquote).not.toBeNull();
    expect(blockquote?.querySelectorAll('p').length).toBe(2);
    expect(blockquote?.querySelector('strong')?.textContent).toBe('Zero-Spend Safety:');
    expect(blockquote?.querySelector('a')?.getAttribute('href')).toBe('/video-studio');
    expect(blockquote?.textContent).not.toContain('>');
  });

  it('renders **bold** around code and internal routes while keeping placeholders as <code>', () => {
    const sample =
      '1. **`MISSING_CREATOR_AFFILIATE_CODE`**: Open **`/video-studio`**; keep `/c/[slug]` and `/api/postback/{network}` as code.';

    const { container } = render(<MarkdownRenderer content={sample} />);
    const strongs = Array.from(container.querySelectorAll('strong'));
    expect(strongs.length).toBe(2);
    expect(strongs[0]?.querySelector('code')?.textContent).toBe('MISSING_CREATOR_AFFILIATE_CODE');
    expect(strongs[1]?.querySelector('a')?.getAttribute('href')).toBe('/video-studio');

    const anchors = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(anchors).toEqual(['/video-studio']);
    expect(container.textContent).not.toContain('**');
  });

  it('recovers from unclosed backticks or **bold** and still renders subsequent valid tokens', () => {
    const sample = 'Stray **unclosed bold and `code` plus `/video-studio`.';
    const { container } = render(<MarkdownRenderer content={sample} />);
    expect(container.querySelector('strong')).toBeNull();
    expect(container.querySelector('code')?.textContent).toBe('code');
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/video-studio');

    const strayTickSample = 'Stray `tick then **still bold**.';
    const { container: tickContainer } = render(<MarkdownRenderer content={strayTickSample} />);
    expect(tickContainer.querySelector('strong')?.textContent).toBe('still bold');
    expect(tickContainer.querySelector('code')).toBeNull();
  });

  it('never turns javascript:, protocol-relative, or path-traversal tokens into links and handles edge tables/fences', () => {
    const xssSample =
      'Unsafe `javascript:alert(1)`, `//evil.com`, and `/dashboard/../admin` stay code.\n\n|---|---|\n\n```bash\necho unclosed';
    const { container } = render(<MarkdownRenderer content={xssSample} />);
    expect(container.querySelectorAll('a').length).toBe(0);
    expect(container.querySelector('table')).toBeNull();
    expect(container.querySelector('pre code')?.textContent).toBe('echo unclosed');
  });
});

describe('RUNBOOK_CATALOG — Bone-and-Marrow BE Pre-Render Scenarios, Formulas & 30 Error Codes', () => {
  const requiredTokens = [
    'MISSING_CREATOR_AFFILIATE_CODE',
    'MIEU_TOAN_RED_NO_GO',
    'BUDGET_CAP_EXCEEDED',
    'KILL_SWITCH_ACTIVE_OR_UNKNOWN',
    'TIER_1_5_HYBRID_72H_CAP_REACHED',
    'SINGAPORE_MAS_PSN08_RETAIL_BAN',
    'BROLL_KEY_OUTSIDE_TENANT_SCOPE',
    'ALL_PROVIDERS_FAILED',
    'WaveSpeedAI',
    'FAL-RTK',
    '/api/campaign-approvals/tick',
    'opc_durable_workflows',
    'fp_sub',
    'V_BE',
  ];

  it('contains all required backend error codes, formulas, and tracker keys in both EN and VI', () => {
    const combinedEn = RUNBOOK_CATALOG.map((sop) => sop.contentEn).join('\n');
    const combinedVi = RUNBOOK_CATALOG.map((sop) => sop.contentVi).join('\n');

    for (const token of requiredTokens) {
      expect(combinedEn, `Missing EN token: ${token}`).toContain(token);
      expect(combinedVi, `Missing VI token: ${token}`).toContain(token);
    }
  });

  it('renders semantic tables and blockquotes across SOP-01, SOP-03, SOP-05, SOP-06, SOP-08 without raw separator pipes', () => {
    const targetSlugs = new Set([
      'quickstart',
      'byok',
      'operations',
      'troubleshooting',
      'security',
      'disaster-recovery',
    ]);
    let tableCount = 0;
    let blockquoteCount = 0;

    for (const sop of RUNBOOK_CATALOG.filter((item) => targetSlugs.has(item.slug))) {
      for (const content of [sop.contentEn, sop.contentVi]) {
        const { container } = render(<MarkdownRenderer content={content} />);
        tableCount += container.querySelectorAll('table').length;
        blockquoteCount += container.querySelectorAll('blockquote').length;
        expect(container.textContent).not.toContain('|---|---|');
        cleanup();
      }
    }

    expect(tableCount).toBeGreaterThanOrEqual(12);
    expect(blockquoteCount).toBeGreaterThanOrEqual(4);
  });
});
