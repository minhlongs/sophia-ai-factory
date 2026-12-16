import { describe, expect, it } from 'vitest';
import { parseCommissionUsdFromTerms } from '../commission-terms-parser';

describe('parseCommissionUsdFromTerms', () => {
  it('parses fixed dollar and USD expressions', () => {
    expect(parseCommissionUsdFromTerms('$35 per verified signup')).toBe(35);
    expect(parseCommissionUsdFromTerms('19.50 USD flat CPA')).toBe(19.5);
  });

  it('computes honest commission from percentage terms when productPriceUsd is provided', () => {
    expect(
      parseCommissionUsdFromTerms('30% Recurring MRR for 12 months', { productPriceUsd: 99 }),
    ).toBe(29.7);
    expect(
      parseCommissionUsdFromTerms('20% Spot & Futures Fee Rebate', { productPriceUsd: 150 }),
    ).toBe(30);
  });

  it('prefers explicit creator-supplied estimatedCommissionUsd over regex parsing', () => {
    expect(
      parseCommissionUsdFromTerms('30% Recurring MRR', { estimatedCommissionUsd: 24.5 }),
    ).toBe(24.5);
    expect(
      parseCommissionUsdFromTerms('$10 base + bonus', { estimatedCommissionUsd: 18 }),
    ).toBe(18);
  });

  it('fails closed (undefined) when percentage terms have no product price or USD estimate', () => {
    expect(parseCommissionUsdFromTerms('30% Recurring MRR for 12 months')).toBeUndefined();
    expect(parseCommissionUsdFromTerms('20% Spot & Futures Fee Rebate', { productPriceUsd: 0 })).toBeUndefined();
    expect(parseCommissionUsdFromTerms('')).toBeUndefined();
    expect(parseCommissionUsdFromTerms(null)).toBeUndefined();
  });
});
