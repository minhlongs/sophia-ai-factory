import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextRequest } from 'next/server';
import { PortalMetricsBanner } from '@/app/[locale]/portal/[agencySlug]/components/portal-metrics-banner';
import { metadata, viewport } from '@/app/layout';
import { handlePublicPipeline } from '@/middleware/public-pipeline';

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
});
