import { describe, it, expect } from 'vitest';
import { buildU29Content, type U29CheckoutSummary } from './u29-contract';

const BASE_SUMMARY: U29CheckoutSummary = {
  userEmail: 'founder@sophia.test',
  currentTier: 'PREMIUM',
  currentTierName: 'Premium',
  currentPriceUsd: 99,
  currentBillingType: 'monthly',
  currentMcuMonthly: 25000,
  currentCampaignsPerMonth: 50,
  currentTeamMembers: 5,
  availableTiersCount: 4,
  lowestMonthlyPriceUsd: 29,
  yearlySavingsPercent: 20,
};

describe('u29-contract (NOWPayments-only enforcement)', () => {
  it('exposes ONLY NOWPayments USDT rail as active in Vietnamese locale', () => {
    const content = buildU29Content('vi', BASE_SUMMARY);

    expect(content.gateways).toHaveLength(1);
    expect(content.gateways[0]?.id).toBe('nowpayments');
    expect(content.gateways[0]?.badge).toBe('Đang hoạt động');
    expect(content.gatewaysBadge).toBe('1 cổng hoạt động');
    expect(content.statusLabel).not.toContain('PayOS');
    expect(content.subtitle).not.toContain('PayOS');
    expect(content.subtitle).not.toContain('VietQR');

    const railsKpi = content.kpis.find((kpi) => kpi.id === 'payment-rails');
    expect(railsKpi?.value).toBe('1 cổng');
    expect(railsKpi?.footnote).toContain('NOWPayments');
    expect(railsKpi?.footnote).not.toContain('PayOS');
  });

  it('exposes ONLY NOWPayments USDT rail as active in English locale', () => {
    const content = buildU29Content('en', BASE_SUMMARY);

    expect(content.gateways).toHaveLength(1);
    expect(content.gateways[0]?.id).toBe('nowpayments');
    expect(content.gateways[0]?.badge).toBe('Operational');
    expect(content.gatewaysBadge).toBe('1 Rail Active');
    expect(content.statusLabel).not.toContain('PayOS');
    expect(content.subtitle).not.toContain('PayOS');
    expect(content.subtitle).not.toContain('VietQR');

    const railsKpi = content.kpis.find((kpi) => kpi.id === 'payment-rails');
    expect(railsKpi?.value).toBe('1 Rail');
    expect(railsKpi?.footnote).toContain('NOWPayments');
    expect(railsKpi?.footnote).not.toContain('PayOS');
  });

  it('formats lifetime billing and unlimited quotas cleanly', () => {
    const content = buildU29Content('en', {
      ...BASE_SUMMARY,
      currentTier: 'MASTER',
      currentBillingType: 'lifetime',
      currentCampaignsPerMonth: 9999,
      currentTeamMembers: 1000,
    });

    const planKpi = content.kpis.find((kpi) => kpi.id === 'active-plan');
    const computeKpi = content.kpis.find((kpi) => kpi.id === 'compute-allowance');
    expect(planKpi?.delta).toContain('Lifetime');
    expect(planKpi?.footnote).toContain('Unlimited seats');
    expect(computeKpi?.delta).toBe('Unlimited campaigns');
  });
});
