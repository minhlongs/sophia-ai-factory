/**
 * Unit tests for `(app)/dashboard/**` → `/vi/dashboard/**` locale redirect shims.
 *
 * Ensures every consolidated legacy non-localized dashboard route redirects
 * cleanly to its canonical `/vi/dashboard/...` locale route.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const redirectMock = vi.hoisted(() =>
  vi.fn((target: string): never => {
    throw new Error(`NEXT_REDIRECT:${target}`);
  }),
);

vi.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

import DashboardRedirectPage from '../page';
import AdminByokRotationRedirectPage from '../admin/byok-rotation/page';
import AdminDomainsRedirectPage from '../admin/domains/page';
import AdminMonitoringRedirectPage from '../admin/monitoring/page';
import AdminSopReviewsRedirectPage from '../admin/sop-reviews/page';
import ProvenanceRedirectPage from '../provenance/page';
import PublishScheduleRedirectPage from '../publish/schedule/page';
import RepurposeRedirectPage from '../repurpose/page';
import SocialPublisherRedirectPage from '../social-publisher/page';
import SopCreatorRedirectPage from '../sop-creator/page';
import SopCreatorApplyRedirectPage from '../sop-creator/apply/page';
import SopCreatorNewRedirectPage from '../sop-creator/new/page';
import SopCreatorListingRedirectPage from '../sop-creator/[id]/page';
import ViralExpansionRedirectPage from '../viral-expansion/page';

describe('(app)/dashboard locale redirect shims', () => {
  beforeEach(() => {
    redirectMock.mockClear();
  });

  const staticRedirects: Array<[string, () => never, string]> = [
    ['/dashboard', DashboardRedirectPage, '/vi/dashboard'],
    ['/dashboard/admin/byok-rotation', AdminByokRotationRedirectPage, '/vi/dashboard/admin/byok-rotation'],
    ['/dashboard/admin/domains', AdminDomainsRedirectPage, '/vi/dashboard/admin/domains'],
    ['/dashboard/admin/monitoring', AdminMonitoringRedirectPage, '/vi/dashboard/admin/monitoring'],
    ['/dashboard/admin/sop-reviews', AdminSopReviewsRedirectPage, '/vi/dashboard/admin/sop-reviews'],
    ['/dashboard/provenance', ProvenanceRedirectPage, '/vi/dashboard/provenance'],
    ['/dashboard/publish/schedule', PublishScheduleRedirectPage, '/vi/dashboard/publish/schedule'],
    ['/dashboard/repurpose', RepurposeRedirectPage, '/vi/dashboard/repurpose'],
    ['/dashboard/social-publisher', SocialPublisherRedirectPage, '/vi/dashboard/social-publisher'],
    ['/dashboard/sop-creator', SopCreatorRedirectPage, '/vi/dashboard/sop-creator'],
    ['/dashboard/sop-creator/apply', SopCreatorApplyRedirectPage, '/vi/dashboard/sop-creator/apply'],
    ['/dashboard/sop-creator/new', SopCreatorNewRedirectPage, '/vi/dashboard/sop-creator/new'],
    ['/dashboard/viral-expansion', ViralExpansionRedirectPage, '/vi/dashboard/viral-expansion'],
  ];

  it.each(staticRedirects)(
    'redirects legacy %s to %s',
    (_legacyPath, PageComponent, expectedTarget) => {
      expect(() => PageComponent()).toThrow(`NEXT_REDIRECT:${expectedTarget}`);
      expect(redirectMock).toHaveBeenCalledTimes(1);
      expect(redirectMock).toHaveBeenCalledWith(expectedTarget);
    },
  );

  it('awaits async params and redirects /dashboard/sop-creator/[id] to /vi/dashboard/sop-creator/[id]', async () => {
    await expect(
      SopCreatorListingRedirectPage({ params: Promise.resolve({ id: 'sop-listing-42' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/vi/dashboard/sop-creator/sop-listing-42');

    expect(redirectMock).toHaveBeenCalledTimes(1);
    expect(redirectMock).toHaveBeenCalledWith('/vi/dashboard/sop-creator/sop-listing-42');
  });
});
