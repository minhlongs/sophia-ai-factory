import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { LeaderboardEntry } from '@/seed/types/affiliate-expansion-types';
import { PodiumRankings } from '../podium-rankings';

const makeEntry = (overrides: Partial<LeaderboardEntry>): LeaderboardEntry => ({
  rank: 1,
  partnerCode: 'PARTNER-1',
  displayName: 'Partner One',
  maskedCode: 'PAR***01',
  tier: 'PLATINUM',
  monthlyMrrUsd: 6500,
  activeConversions: 42,
  commissionEarnedUsd: 1950,
  bonusRewardUsd: 500,
  isTopThree: true,
  ...overrides,
});

const fullPodium: LeaderboardEntry[] = [
  makeEntry({ rank: 1, maskedCode: 'TOP***01', tier: 'PLATINUM', monthlyMrrUsd: 6500, bonusRewardUsd: 500 }),
  makeEntry({ rank: 2, maskedCode: 'TOP***02', tier: 'GOLD', monthlyMrrUsd: 3200, bonusRewardUsd: 250 }),
  makeEntry({ rank: 3, maskedCode: 'TOP***03', tier: 'SILVER', monthlyMrrUsd: 1200, bonusRewardUsd: 100 }),
];

describe('PodiumRankings', () => {
  it('returns null when topAffiliates is empty', () => {
    const { container } = render(<PodiumRankings isVi={false} topAffiliates={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders full top 3 podium in English', () => {
    render(<PodiumRankings isVi={false} topAffiliates={fullPodium} />);

    expect(screen.getByText('Top 3 Champions Podium')).toBeDefined();
    expect(screen.getByText(/Winner #1/)).toBeDefined();
    expect(screen.getByText('#2')).toBeDefined();
    expect(screen.getByText('#3')).toBeDefined();
    expect(screen.getByText('TOP***01')).toBeDefined();
    expect(screen.getByText('TOP***02')).toBeDefined();
    expect(screen.getByText('TOP***03')).toBeDefined();
    expect(screen.getAllByText('MRR Vol')).toHaveLength(3);
    expect(screen.getAllByText('Bonus')).toHaveLength(3);
    expect(screen.getByText('+$500')).toBeDefined();
    expect(screen.getByText('+$250')).toBeDefined();
    expect(screen.getByText('+$100')).toBeDefined();
  });

  it('renders full top 3 podium in Vietnamese', () => {
    render(<PodiumRankings isVi={true} topAffiliates={fullPodium} />);

    expect(screen.getByText('Bục Vinh Danh Top 3')).toBeDefined();
    expect(screen.getByText(/Quán Quân #1/)).toBeDefined();
    expect(screen.getAllByText('Doanh số MRR')).toHaveLength(3);
    expect(screen.getAllByText('Thưởng Thêm')).toHaveLength(3);
  });

  it('renders open slot fallbacks when ranks are missing in both locales', () => {
    const onlyRankTwo = [makeEntry({ rank: 2, maskedCode: 'ONLY***2', tier: 'GOLD' })];

    const { rerender } = render(<PodiumRankings isVi={false} topAffiliates={onlyRankTwo} />);
    expect(screen.getByText('ONLY***2')).toBeDefined();
    expect(screen.getAllByText('Available')).toHaveLength(2);

    rerender(<PodiumRankings isVi={true} topAffiliates={onlyRankTwo} />);
    expect(screen.getAllByText('Đang mở')).toHaveLength(2);
  });
});
