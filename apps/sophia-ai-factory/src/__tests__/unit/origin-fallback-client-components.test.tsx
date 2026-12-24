/**
 * Client-component regression & coverage suite for Issue #435.
 * Verifies migrated client components use deterministic PRODUCTION_TECHNICAL_ORIGIN
 * / PRODUCTION_TECHNICAL_HOSTNAME defaults without legacy hostnames.
 */

import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import {
  PRODUCTION_TECHNICAL_HOSTNAME,
  PRODUCTION_TECHNICAL_ORIGIN,
} from '@/seed/domain/technical-identity';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/navigation', () => ({
  Link: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { AffiliateTrackingLinksCard } from '@/components/affiliates/portal/affiliate-tracking-links-card';
import AffiliatePortalPage from '@/components/stitch/screens/affiliate-portal/affiliate-portal-page';
import AffiliateDashboardPage from '@/components/stitch/screens/affiliate/affiliate-dashboard-page';
import { InstallationWebhookTab } from '@/forest/components/sop/installation-webhook-tab';

describe('Issue #435 — Client Component Canonical Origin Defaults', () => {
  it('AffiliateTrackingLinksCard defaults baseUrl to PRODUCTION_TECHNICAL_ORIGIN', () => {
    const { container } = render(<AffiliateTrackingLinksCard partnerCode="DEMO_CODE" />);
    const input = container.querySelector('input[readonly]') as HTMLInputElement | null;
    expect(input?.value ?? container.innerHTML).toContain(PRODUCTION_TECHNICAL_ORIGIN);
    expect(container.innerHTML).not.toContain('agencyos-openclaw.workers.dev');
  });

  it('AffiliatePortalPage renders canonical affiliate link without legacy host', () => {
    const { container } = render(<AffiliatePortalPage />);
    expect(container.innerHTML).toContain(`${PRODUCTION_TECHNICAL_ORIGIN}/ref/abc123`);
    expect(container.innerHTML).not.toContain('agencyos-openclaw.workers.dev');
  });

  it('AffiliateDashboardPage defaults referralLink to PRODUCTION_TECHNICAL_ORIGIN', () => {
    const { container } = render(<AffiliateDashboardPage />);
    expect(container.innerHTML).toContain(`${PRODUCTION_TECHNICAL_ORIGIN}/r/jane-8472`);
    expect(container.innerHTML).not.toContain('agencyos-openclaw.workers.dev');
  });

  it('InstallationWebhookTab uses PRODUCTION_TECHNICAL_ORIGIN for webhook URL', () => {
    const { container } = render(
      <InstallationWebhookTab installationId="inst_1" onRegenSecret={async () => ({})} />,
    );
    expect(container.textContent).toContain(`${PRODUCTION_TECHNICAL_ORIGIN}/api/v1/sop/inst_1/trigger`);
    expect(container.textContent).not.toContain('agencyos-openclaw.workers.dev');
    expect(PRODUCTION_TECHNICAL_HOSTNAME).toBe('sophia-ai-factory.minhlong-rice.workers.dev');
  });
});
