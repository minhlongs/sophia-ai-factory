import { describe, it, expect } from 'vitest';
import { scoreBudget, scoreAuthority } from '../criteria-evaluator';

describe('scoreBudget', () => {
  it('scores stated ARR and MCU tiers accurately', () => {
    expect(scoreBudget({ statedBudgetArr: 120_000 }).score).toBe(25);
    expect(scoreBudget({ statedMonthlyMcu: 300_000 }).score).toBe(25);
    expect(scoreBudget({ statedBudgetArr: 60_000 }).score).toBe(20);
    expect(scoreBudget({ statedMonthlyMcu: 120_000 }).score).toBe(20);
    expect(scoreBudget({ statedBudgetArr: 30_000 }).score).toBe(16);
    expect(scoreBudget({ statedMonthlyMcu: 60_000 }).score).toBe(16);
    expect(scoreBudget({ statedBudgetArr: 15_000 }).score).toBe(12);
    expect(scoreBudget({ statedBudgetArr: 5_000 }).score).toBe(5);
  });

  it('infers budget from company revenue range when ARR and MCU are unstated', () => {
    expect(scoreBudget({ companyRevenueRange: '<$1M' }).score).toBe(5);
    expect(scoreBudget({ companyRevenueRange: '> $50M' }).score).toBe(20);
    expect(scoreBudget({ companyRevenueRange: '10M-50M' }).score).toBe(15);
    expect(scoreBudget({ companyRevenueRange: '1M-10M' }).score).toBe(10);
    expect(scoreBudget({}).score).toBe(5);
  });

  it('applies enterprise (+5) and mid-market (+3) revenue bonus when ARR > 0', () => {
    const ent = scoreBudget({ statedBudgetArr: 15_000, companyRevenueRange: '50M+' });
    expect(ent.score).toBe(17);
    expect(ent.details.revenueBonus).toBe(5);

    const mid = scoreBudget({ statedBudgetArr: 15_000, companyRevenueRange: '10M - 50M' });
    expect(mid.score).toBe(15);
    expect(mid.details.revenueBonus).toBe(3);

    const capped = scoreBudget({ statedBudgetArr: 100_000, companyRevenueRange: '>50M' });
    expect(capped.score).toBe(25);
  });

  it('re-exports scoreAuthority', () => {
    expect(typeof scoreAuthority).toBe('function');
  });
});
