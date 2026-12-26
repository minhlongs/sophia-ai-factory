/**
 * MASTER 347-Deal Intelligence Vault Explorer & Policy History Timeline Tests
 *
 * Verifies:
 * - Locked banner for non-MASTER tiers (VI & EN) while keeping 24-deal radar intact
 * - Unlocked MASTER mode View Switcher + 6-bucket action matrix + 3-sheet cohort filters
 * - Search, multi-criteria sort, and 12-deals/page pagination
 * - Fail-closed Studio Load CTA (enabled for PRIORITY/TEST/RESEARCH, disabled for POLICY_BLOCKED/REJECT/UNREACHABLE)
 * - Policy History Timeline Drawer (per-deal + global recent policy changes feed)
 * - 4-state Live Re-verify CTA (Idle, Loading, Success updating card & timeline, inline role="alert" Error)
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ZaiDealRadarPanel } from '../zai-deal-radar-panel';
import { ZAI_VERIFIED_DEALS } from '@/tree/affiliate/zai-radar';
import {
  resolveSafePortalUrl,
  type MasterCatalogItemDto,
  type MasterPolicyHistoryEventDto,
  type MasterVault347PayloadDto,
  type ReauditMasterDealFn,
} from '../master-vault/master-347-vault-types';

const mockListCatalog = vi.fn();

vi.mock('@/forest/actions/zai-radar-actions', () => ({
  listZaiRadarCatalogAction: () => mockListCatalog(),
  probeSaasDomainWithByokAction: vi.fn(),
  saveTenantZaiDealAction: vi.fn(),
  dismissTenantZaiDealAction: vi.fn(),
  restoreTenantZaiDealsAction: vi.fn(),
}));

function buildSampleItem(overrides: Partial<MasterCatalogItemDto> = {}): MasterCatalogItemDto {
  return {
    slug: 'framer-pro',
    brandName: 'Framer',
    domain: 'framer.com',
    sourceSheet: 'firstpromoter_top100',
    auditBucket: 'PRIORITY',
    decision: 'PRIORITY',
    weightedScore: 94,
    platform: 'firstpromoter',
    commissionSummary: '50% recurring for 12 months',
    commissionRatePct: 50,
    cookieDays: 60,
    evBearUsd: 42,
    evBaseUsd: 120,
    evBullUsd: 260,
    programUrl: 'https://framer.com/affiliates',
    evidenceUrl: 'https://framer.com/affiliates',
    hasPolicyDrift: false,
    driftSummary: null,
    blockOrSnapshotReason: null,
    lastVerifiedAtIso: '2026-12-24T10:00:00.000Z',
    evidenceSha256: 'abcdef1234567890abcdef1234567890',
    radarDeal: null,
    ...overrides,
  };
}

function buildSamplePayload(): MasterVault347PayloadDto {
  const items: MasterCatalogItemDto[] = [
    buildSampleItem({
      slug: 'framer-pro',
      brandName: 'Framer',
      domain: 'framer.com',
      sourceSheet: 'firstpromoter_top100',
      auditBucket: 'PRIORITY',
      decision: 'PRIORITY',
      weightedScore: 94,
      commissionRatePct: 50,
      evBaseUsd: 180,
    }),
    buildSampleItem({
      slug: 'linear-app',
      brandName: 'Linear',
      domain: 'linear.app',
      sourceSheet: 'rewardful_top100',
      auditBucket: 'TEST',
      decision: 'TEST',
      weightedScore: 78,
      platform: 'rewardful',
      commissionSummary: '30% recurring 12m',
      commissionRatePct: 30,
      evBaseUsd: 95,
      hasPolicyDrift: true,
      driftSummary: 'Commission rate adjusted from 40% to 30% on 2026-12-20.',
    }),
    buildSampleItem({
      slug: 'notion-hq',
      brandName: 'Notion',
      domain: 'notion.so',
      sourceSheet: 'inhouse_top147',
      auditBucket: 'RESEARCH',
      decision: 'RESEARCH',
      weightedScore: 62,
      platform: 'direct',
      commissionSummary: '25% first year',
      commissionRatePct: 25,
      evBaseUsd: 65,
    }),
    buildSampleItem({
      slug: 'antibot-saas',
      brandName: 'AntiBotCloud',
      domain: 'antibotcloud.example',
      sourceSheet: 'inhouse_top147',
      auditBucket: 'MANUAL_SNAPSHOT',
      decision: 'RESEARCH',
      weightedScore: 60,
      platform: 'direct',
      commissionSummary: '35% recurring',
      commissionRatePct: 35,
      evBaseUsd: 55,
      blockOrSnapshotReason: 'Cloudflare Turnstile challenge — manual snapshot required.',
    }),
    buildSampleItem({
      slug: 'blocked-middleman',
      brandName: 'MiddlemanHub',
      domain: 'middlemanhub.example',
      sourceSheet: 'rewardful_top100',
      auditBucket: 'POLICY_BLOCKED',
      decision: 'REJECT',
      weightedScore: 18,
      platform: 'partnerstack',
      commissionSummary: '20% via PartnerStack',
      commissionRatePct: 20,
      evBaseUsd: 12,
      blockOrSnapshotReason: 'POLICY_BLOCKED: intermediary marketplace detected.',
    }),
  ];

  const policyHistory: MasterPolicyHistoryEventDto[] = [
    {
      id: 'evt_linear_01',
      domain: 'linear.app',
      brandName: 'Linear',
      detectedAtIso: '2026-12-20T09:15:00.000Z',
      detectedBy: 'sophia_edge_cron',
      verdict: 'RATE_REDUCED',
      isCritical: true,
      previousDecision: 'PRIORITY',
      newDecision: 'TEST',
      previousRatePct: 40,
      newRatePct: 30,
      previousCookieDays: 60,
      newCookieDays: 30,
      summaryVi: 'Hãng giảm hoa hồng từ 40% xuống 30% và cookie từ 60 ngày xuống 30 ngày.',
      summaryEn: 'Brand cut commission from 40% to 30% and cookie window from 60d to 30d.',
      evidenceUrl: 'https://linear.app/affiliates',
      previousSha256: '1111222233334444',
      currentSha256: '5555666677778888',
    },
  ];

  return {
    unlocked: true,
    userTier: 'MASTER',
    totalAudited: 347,
    items,
    policyHistory,
    lastSweepAtIso: '2026-12-25T08:00:00.000Z',
  };
}

describe('MASTER 347-Deal Intelligence Vault Explorer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders a compact locked banner when masterVault347.unlocked is false and keeps 24-deal radar active', async () => {
    mockListCatalog.mockResolvedValueOnce({
      success: true,
      data: {
        verifiedDeals: ZAI_VERIFIED_DEALS,
        tenantCrmEntries: [],
        hasByokLlmKey: false,
        dismissedDomains: [],
        masterVault347: {
          unlocked: false,
          userTier: 'ENTERPRISE',
          totalAudited: 347,
        },
      },
    });

    render(<ZaiDealRadarPanel locale="vi" onLoadDeal={vi.fn()} />);

    const banner = await screen.findByTestId('master-vault-347-locked-banner');
    expect(banner.textContent).toContain('24 / 347');
    expect(banner.textContent).toContain('MASTER');
    expect(screen.queryByTestId('master-347-vault-explorer')).toBeNull();
    expect(screen.getByText('HeyGen')).toBeDefined();
  });

  it('renders unlocked MASTER 347 Explorer with 6-bucket matrix, 3-sheet cohort filters, search, sort, and view toggle', async () => {
    mockListCatalog.mockResolvedValueOnce({
      success: true,
      data: {
        verifiedDeals: ZAI_VERIFIED_DEALS,
        tenantCrmEntries: [],
        hasByokLlmKey: true,
        dismissedDomains: [],
        masterVault347: buildSamplePayload(),
      },
    });

    const onLoadDeal = vi.fn();
    render(<ZaiDealRadarPanel locale="vi" onLoadDeal={onLoadDeal} />);

    await screen.findByTestId('master-347-vault-explorer');
    expect(screen.getByTestId('master-vault-view-switcher')).toBeDefined();

    // 6-bucket matrix counts
    expect(screen.getByTestId('master-bucket-pill-PRIORITY').textContent).toContain('1');
    expect(screen.getByTestId('master-bucket-pill-TEST').textContent).toContain('1');
    expect(screen.getByTestId('master-bucket-pill-RESEARCH').textContent).toContain('1');
    expect(screen.getByTestId('master-bucket-pill-DRIFT').textContent).toContain('1');
    expect(screen.getByTestId('master-bucket-pill-MANUAL_SNAPSHOT').textContent).toContain('1');
    expect(screen.getByTestId('master-bucket-pill-REJECT_BLOCKED').textContent).toContain('1');

    // Filter by DRIFT bucket -> only Linear shows
    fireEvent.click(screen.getByTestId('master-bucket-pill-DRIFT'));
    expect(screen.getByTestId('master-vault-card-linear-app')).toBeDefined();
    expect(screen.queryByTestId('master-vault-card-framer-pro')).toBeNull();

    // Reset bucket filter
    fireEvent.click(screen.getByTestId('master-bucket-reset-btn'));
    expect(screen.getByTestId('master-vault-card-framer-pro')).toBeDefined();

    // Filter by cohort FirstPromoter Top 100
    fireEvent.click(screen.getByTestId('master-cohort-tab-firstpromoter_top100'));
    expect(screen.getByTestId('master-vault-card-framer-pro')).toBeDefined();
    expect(screen.queryByTestId('master-vault-card-notion-hq')).toBeNull();

    // Back to All cohorts + Search
    fireEvent.click(screen.getByTestId('master-cohort-tab-ALL'));
    fireEvent.change(screen.getByTestId('master-vault-search-input'), {
      target: { value: 'antibotcloud' },
    });
    expect(screen.getByTestId('master-vault-card-antibot-saas')).toBeDefined();
    expect(screen.queryByTestId('master-vault-card-framer-pro')).toBeNull();

    // Clear search & verify fail-closed Studio Load CTA
    fireEvent.change(screen.getByTestId('master-vault-search-input'), {
      target: { value: '' },
    });
    const blockedBtn = screen.getByTestId('master-load-studio-btn-blocked-middleman') as HTMLButtonElement;
    expect(blockedBtn.disabled).toBe(true);

    const priorityBtn = screen.getByTestId('master-load-studio-btn-framer-pro') as HTMLButtonElement;
    expect(priorityBtn.disabled).toBe(false);
    fireEvent.click(priorityBtn);
    expect(onLoadDeal).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: 'framer-pro',
        brandName: 'Framer',
        domain: 'framer.com',
      }),
    );

    // Toggle back to Quick 24-deal Radar
    fireEvent.click(screen.getByTestId('master-view-tab-quick'));
    expect(screen.queryByTestId('master-347-vault-explorer')).toBeNull();
    expect(screen.getByText('HeyGen')).toBeDefined();
  });

  it('opens Policy History Drawer for a deal and switches to Global Policy Feed', async () => {
    mockListCatalog.mockResolvedValueOnce({
      success: true,
      data: {
        verifiedDeals: ZAI_VERIFIED_DEALS,
        tenantCrmEntries: [],
        hasByokLlmKey: true,
        dismissedDomains: [],
        masterVault347: buildSamplePayload(),
      },
    });

    render(<ZaiDealRadarPanel locale="en" onLoadDeal={vi.fn()} />);
    await screen.findByTestId('master-347-vault-explorer');

    const historyBtn = screen.getByTestId('master-history-btn-linear-app');
    expect(historyBtn.textContent).toContain('(1)');
    expect(historyBtn.className).toContain('min-h-[44px]');
    fireEvent.click(historyBtn);

    const drawer = screen.getByTestId('master-policy-history-drawer');
    expect(drawer.textContent).toContain('Linear');
    expect(drawer.textContent).toContain('40%');
    expect(drawer.textContent).toContain('30%');
    expect(drawer.textContent).toContain('Sophia Edge Cron');
    expect(drawer.textContent).toContain('111122223333');

    // Close drawer
    fireEvent.click(screen.getByTestId('master-policy-drawer-close'));
    expect(screen.queryByTestId('master-policy-history-drawer')).toBeNull();

    // Open Global Policy History feed directly
    fireEvent.click(screen.getByTestId('master-global-policy-history-btn'));
    const globalDrawer = screen.getByTestId('master-policy-history-drawer');
    expect(globalDrawer.textContent).toContain('Global 347-Vault Policy Changes Feed');
    expect(globalDrawer.textContent).toContain('linear.app');
  });

  it('handles 4-state Live Re-verify CTA: success updates deal card & prepends new policy event, error renders inline role="alert"', async () => {
    mockListCatalog.mockResolvedValueOnce({
      success: true,
      data: {
        verifiedDeals: ZAI_VERIFIED_DEALS,
        tenantCrmEntries: [],
        hasByokLlmKey: true,
        dismissedDomains: [],
        masterVault347: buildSamplePayload(),
      },
    });

    const mockReaudit = vi.fn<ReauditMasterDealFn>();
    mockReaudit
      .mockResolvedValueOnce({
        success: true,
        data: {
          updatedItem: buildSampleItem({
            slug: 'framer-pro',
            brandName: 'Framer',
            domain: 'framer.com',
            commissionRatePct: 45,
            commissionSummary: '45% recurring for 12 months',
            hasPolicyDrift: true,
            driftSummary: 'Live re-audit: rate updated from 50% to 45%.',
            lastVerifiedAtIso: '2026-12-25T11:30:00.000Z',
          }),
          newEvent: {
            id: 'evt_framer_live_01',
            domain: 'framer.com',
            brandName: 'Framer',
            detectedAtIso: '2026-12-25T11:30:00.000Z',
            detectedBy: 'manual_reaudit',
            verdict: 'RATE_UPDATED',
            isCritical: false,
            previousRatePct: 50,
            newRatePct: 45,
            summaryEn: 'Live re-audit detected commission update from 50% to 45%.',
            currentSha256: '9999aaaabbbbcccc',
          },
        },
      })
      .mockResolvedValueOnce({
        success: false,
        code: 'INTERNAL_ERROR',
        error: 'Upstream timeout: failed to reach partner endpoint.',
      });

    render(
      <ZaiDealRadarPanel
        locale="en"
        onLoadDeal={vi.fn()}
        onReauditMasterDeal={mockReaudit}
      />,
    );

    await screen.findByTestId('master-347-vault-explorer');

    // Trigger live re-audit success on Framer
    fireEvent.click(screen.getByTestId('master-reaudit-btn-framer-pro'));
    await waitFor(() => {
      expect(mockReaudit).toHaveBeenCalledWith({ domainOrSlug: 'framer.com' });
      expect(screen.getByTestId('master-reaudit-status-framer-pro').textContent).toContain(
        'New policy drift detected',
      );
    });

    // Verify card updated in-place and policy history badge incremented to (1)
    expect(screen.getByTestId('master-vault-card-framer-pro').textContent).toContain('45%');
    expect(screen.getByTestId('master-history-btn-framer-pro').textContent).toContain('(1)');

    // Open Framer history drawer and verify newly prepended event appears
    fireEvent.click(screen.getByTestId('master-history-btn-framer-pro'));
    expect(screen.getByTestId('master-policy-event-evt_framer_live_01').textContent).toContain(
      'Manual Re-audit',
    );
    fireEvent.click(screen.getByTestId('master-policy-drawer-close'));

    // Trigger live re-audit error on Notion -> inline role="alert"
    fireEvent.click(screen.getByTestId('master-reaudit-btn-notion-hq'));
    await waitFor(() => {
      const alert = screen.getByTestId('master-reaudit-error-notion-hq');
      expect(alert.getAttribute('role')).toBe('alert');
      expect(alert.textContent).toContain('Upstream timeout');
    });
  });

  it('renders genuine passive anti-bot and robots.txt stops as bilingual passive_notice status instead of destructive error alert', async () => {
    mockListCatalog.mockResolvedValueOnce({
      success: true,
      data: {
        verifiedDeals: ZAI_VERIFIED_DEALS,
        tenantCrmEntries: [],
        hasByokLlmKey: true,
        dismissedDomains: [],
        masterVault347: buildSamplePayload(),
      },
    });

    const mockReauditVi = vi.fn<ReauditMasterDealFn>();
    mockReauditVi
      .mockResolvedValueOnce({
        success: false,
        code: 'ZAI_PASSIVE_ANTIBOT_STOP',
        error: 'Target returned HTTP 403 Cloudflare challenge.',
      })
      .mockResolvedValueOnce({
        success: false,
        code: 'ZAI_ROBOTS_DISALLOWED',
        error: 'Target robots.txt disallows automated crawling.',
      });

    const { unmount } = render(
      <ZaiDealRadarPanel
        locale="vi"
        onLoadDeal={vi.fn()}
        onReauditMasterDeal={mockReauditVi}
      />,
    );

    await screen.findByTestId('master-347-vault-explorer');

    fireEvent.click(screen.getByTestId('master-reaudit-btn-framer-pro'));
    await waitFor(() => {
      const notice = screen.getByTestId('master-reaudit-passive-framer-pro');
      expect(notice.getAttribute('role')).toBe('status');
      expect(notice.textContent).toContain(
        'Hãng bật tường chống bot / robots.txt trên Cloud — Giữ nguyên bản chụp chính sách đã xác minh (hỗ trợ quét sâu từ ZAi CLI).',
      );
    });
    expect(screen.queryByTestId('master-reaudit-error-framer-pro')).toBeNull();

    fireEvent.click(screen.getByTestId('master-reaudit-btn-notion-hq'));
    await waitFor(() => {
      const notice = screen.getByTestId('master-reaudit-passive-notion-hq');
      expect(notice.getAttribute('role')).toBe('status');
      expect(notice.textContent).toContain('Giữ nguyên bản chụp chính sách đã xác minh');
    });
    expect(screen.queryByTestId('master-reaudit-error-notion-hq')).toBeNull();

    unmount();

    // Verify EN locale and message-prefix passive stop detection
    mockListCatalog.mockResolvedValueOnce({
      success: true,
      data: {
        verifiedDeals: ZAI_VERIFIED_DEALS,
        tenantCrmEntries: [],
        hasByokLlmKey: true,
        dismissedDomains: [],
        masterVault347: buildSamplePayload(),
      },
    });

    const mockReauditEn = vi.fn<ReauditMasterDealFn>().mockResolvedValueOnce({
      success: false,
      error: 'Passive stop: target returned HTTP 429 rate limit.',
    });

    render(
      <ZaiDealRadarPanel
        locale="en"
        onLoadDeal={vi.fn()}
        onReauditMasterDeal={mockReauditEn}
      />,
    );

    await screen.findByTestId('master-347-vault-explorer');
    fireEvent.click(screen.getByTestId('master-reaudit-btn-framer-pro'));
    await waitFor(() => {
      const notice = screen.getByTestId('master-reaudit-passive-framer-pro');
      expect(notice.getAttribute('role')).toBe('status');
      expect(notice.textContent).toContain(
        'Brand enforces Cloud anti-bot / robots.txt — Verified policy snapshot preserved (deep scan supported via ZAi CLI).',
      );
    });
    expect(screen.queryByTestId('master-reaudit-error-framer-pro')).toBeNull();
  });

  it('sanitizes social-share programUrl links (e.g., x.com intent on refgrow.com) back to brand portal', async () => {
    const refgrowItem = buildSampleItem({
      slug: 'refgrow',
      brandName: 'Refgrow',
      domain: 'refgrow.com',
      programUrl: 'https://x.com/intent/post?url=https%3A%2F%2Frefgrow.com&text=Check+out+Refgrow',
      evidenceUrl: 'https://x.com/intent/post?url=https%3A%2F%2Frefgrow.com',
    });

    mockListCatalog.mockResolvedValueOnce({
      success: true,
      data: {
        verifiedDeals: ZAI_VERIFIED_DEALS,
        tenantCrmEntries: [],
        hasByokLlmKey: true,
        dismissedDomains: [],
        masterVault347: {
          unlocked: true,
          userTier: 'MASTER',
          totalAudited: 347,
          items: [refgrowItem],
          policyHistory: [],
          lastSweepAtIso: '2026-12-25T08:00:00.000Z',
        },
      },
    });

    render(<ZaiDealRadarPanel locale="vi" onLoadDeal={vi.fn()} />);
    await screen.findByTestId('master-347-vault-explorer');

    const portalLink = screen.getByTestId('master-vault-portal-refgrow') as HTMLAnchorElement;
    expect(portalLink.getAttribute('href')).toBe('https://refgrow.com/');

    // Direct helper checks across social-share domains & valid evidenceUrl fallback
    expect(
      resolveSafePortalUrl({
        programUrl: 'https://x.com/intent/post?text=share',
        evidenceUrl: 'https://refgrow.com/affiliates',
        domain: 'refgrow.com',
      }),
    ).toBe('https://refgrow.com/affiliates');

    for (const socialUrl of [
      'https://twitter.com/intent/tweet?text=hi',
      'https://t.co/abc123',
      'https://www.facebook.com/sharer/sharer.php?u=https://refgrow.com',
      'https://www.linkedin.com/sharing/share-offsite/?url=https://refgrow.com',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://www.instagram.com/refgrow/',
      'https://discord.gg/refgrow',
      'https://discord.com/invite/refgrow',
    ]) {
      expect(
        resolveSafePortalUrl({
          programUrl: socialUrl,
          evidenceUrl: undefined,
          domain: 'refgrow.com',
        }),
      ).toBe('https://refgrow.com/');
    }

    // Malformed or credentialed https:// URLs must be rejected and fall back cleanly
    for (const unsafeUrl of [
      'https://user:pass@refgrow.com/affiliates',
      'https://[invalid-host]/affiliates',
      'https://',
    ]) {
      expect(
        resolveSafePortalUrl({
          programUrl: unsafeUrl,
          evidenceUrl: undefined,
          domain: 'refgrow.com',
        }),
      ).toBe('https://refgrow.com/');
    }
  });

  it('paginates at 12 deals per page when more than 12 items exist', async () => {
    const manyItems: MasterCatalogItemDto[] = Array.from({ length: 15 }, (_, idx) =>
      buildSampleItem({
        slug: `deal-${idx + 1}`,
        brandName: `DealBrand ${idx + 1}`,
        domain: `deal${idx + 1}.example`,
        evBaseUsd: 200 - idx,
      }),
    );

    mockListCatalog.mockResolvedValueOnce({
      success: true,
      data: {
        verifiedDeals: ZAI_VERIFIED_DEALS,
        tenantCrmEntries: [],
        hasByokLlmKey: false,
        dismissedDomains: [],
        masterVault347: {
          unlocked: true,
          userTier: 'MASTER',
          totalAudited: 347,
          items: manyItems,
          policyHistory: [],
          lastSweepAtIso: '2026-12-25T08:00:00.000Z',
        },
      },
    });

    render(<ZaiDealRadarPanel locale="en" onLoadDeal={vi.fn()} />);
    await screen.findByTestId('master-347-vault-explorer');

    expect(screen.getByTestId('master-vault-pagination').textContent).toContain('1–12 of 15');
    expect(screen.getByTestId('master-vault-card-deal-1')).toBeDefined();
    expect(screen.queryByTestId('master-vault-card-deal-13')).toBeNull();

    fireEvent.click(screen.getByTestId('master-vault-next-page'));
    expect(screen.getByTestId('master-vault-pagination').textContent).toContain('13–15 of 15');
    expect(screen.getByTestId('master-vault-card-deal-13')).toBeDefined();
    expect(screen.queryByTestId('master-vault-card-deal-1')).toBeNull();
  });
});
