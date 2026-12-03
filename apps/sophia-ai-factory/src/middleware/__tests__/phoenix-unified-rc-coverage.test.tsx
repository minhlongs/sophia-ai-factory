import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextRequest } from 'next/server';
import { PortalMetricsBanner } from '@/app/[locale]/portal/[agencySlug]/components/portal-metrics-banner';
import { metadata, viewport } from '@/app/layout';
import { handlePublicPipeline } from '@/middleware/public-pipeline';
import { buildCmdKActionList } from '@/forest/components/cmd-k/cmd-k-action-builder';
import { buildU06Content } from '@/components/stitch/v2/u06/u06-contract';
import { buildU13Content } from '@/components/stitch/v2/u13/u13-contract';
import { buildU23Content } from '@/components/stitch/v2/u23/u23-contract';
import { buildU30Content } from '@/components/stitch/v2/u30/u30-contract';

describe('Phoenix unified RC — PortalMetricsBanner, PWA metadata, and localized middleware exemptions', () => {
  it('renders truthful unavailable states in PortalMetricsBanner for VI and EN without synthetic KPIs', () => {
    const agency = { brandName: 'Acme Agency', primaryColor: '#6366F1' } as never;
    const { rerender } = render(
      <PortalMetricsBanner
        agency={agency}
        deliverablesCount={3}
        isVi={false}
      />,
    );
    expect(screen.getByText('3')).toBeDefined();
    expect(screen.getByText('Telemetry not connected')).toBeDefined();
    expect(screen.queryByText('6,850')).toBeNull();
    expect(screen.queryByText('99.9%')).toBeNull();

    rerender(
      <PortalMetricsBanner
        agency={agency}
        deliverablesCount={5}
        isVi={true}
      />,
    );
    expect(screen.getByText('5')).toBeDefined();
    expect(screen.getByText('Chưa đồng bộ telemetry')).toBeDefined();
  });

  it('exports canonical PWA manifest, viewportFit cover, and dual-theme colors from root layout', () => {
    expect(metadata.manifest).toBe('/manifest.json');
    expect(viewport.viewportFit).toBe('cover');
    expect(Array.isArray(viewport.themeColor)).toBe(true);
  });

  it.each([
    '/vi/settings/system-health',
    '/vi/settings/usage',
    '/vi/settings/white-label',
    '/vi/checkout/failure',
    '/vi/affiliates/invite/tok_123',
    '/en/settings/system-health/',
  ])('preserves localized-only route %s without stripping locale prefix in handlePublicPipeline', async (pathname) => {
    const req = new NextRequest(`http://localhost:3000${pathname}`);
    const res = await handlePublicPipeline(req, null, new Headers(), 'nonce-test', false);
    // NextResponse.next() does not emit a rewrite to the bare path
    expect(res.headers.get('x-middleware-rewrite')).toBeNull();
  });

  it('navigates CmdK admin actions to /dashboard/admin/monitoring without 404s', () => {
    const visited: string[] = [];
    const actions = buildCmdKActionList({
      isAdmin: true,
      installations: [],
      missions: [],
      labels: {
        openMarketplace: 'Marketplace',
        adminOps: 'Ops',
        showQueueDepth: 'Queue',
      },
      onNavigate: (href) => visited.push(href),
      onRunSop: () => {},
    });
    const ops = actions.find((a) => a.id === 'admin:ops');
    const queue = actions.find((a) => a.id === 'admin:queue');
    expect(ops).toBeDefined();
    expect(queue).toBeDefined();
    ops?.onSelect();
    queue?.onSelect();
    expect(visited).toEqual([
      '/dashboard/admin/monitoring',
      '/dashboard/admin/monitoring?tab=queue',
    ]);
  });

  it('builds localized VI and EN Stitch v2 navigation contracts (U06, U13, U23, U30) without legacy 404 hrefs', () => {
    for (const locale of ['vi', 'en'] as const) {
      const u06 = buildU06Content(locale);
      const u13 = buildU13Content(locale);
      const u23 = buildU23Content(locale, [], {
        activeChannelCount: 1,
        showApprovalBanner: false,
        nowMs: Date.now(),
      } as never);
      const u30 = buildU30Content(locale, {
        currentTier: 'PRO',
        userName: 'Founder',
        userEmail: 'founder@example.com',
        configuredProviders: [],
      } as never);
      const serialized = JSON.stringify({ u06, u13, u23, u30 });
      expect(serialized).not.toContain('"/dashboard/analytics"');
      expect(serialized).not.toContain('"/dashboard/billing"');
      expect(serialized).not.toContain('"/dashboard/publishing"');
      expect(serialized).not.toContain('"/dashboard/setup"');
    }
  });
});
