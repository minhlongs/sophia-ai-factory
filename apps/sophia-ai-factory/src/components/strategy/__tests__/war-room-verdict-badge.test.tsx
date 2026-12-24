import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { WarRoomVerdictBadge } from '../war-room-verdict-badge';

describe('WarRoomVerdictBadge', () => {
  it('renders GREEN_GO verdict in Vietnamese with tabular-nums break-even views', () => {
    render(<WarRoomVerdictBadge verdict="GREEN_GO" estimatedBreakEvenViews={12500} locale="vi" />);

    const status = screen.getByRole('status');
    expect(status).toBeDefined();
    expect(status.textContent).toContain('Nên chạy ngay');
    expect(status.textContent).toContain('Ước tính cần');
    expect(status.textContent).toContain('lượt xem để hòa vốn');

    const numEl = status.querySelector('.tabular-nums');
    expect(numEl).not.toBeNull();
    expect(numEl?.textContent).toContain('~12');
  });

  it('renders YELLOW_PROBE_ONLY verdict in English with plain language and zero math jargon', () => {
    render(
      <WarRoomVerdictBadge verdict="YELLOW_PROBE_ONLY" estimatedBreakEvenViews={4500} locale="en" />,
    );

    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Small test only');
    expect(status.textContent).toContain('Est. ~4,500 views to break even');
    expect(status.textContent).not.toMatch(/\b(EPC|Beta|Thompson|CVR|CTR)\b/i);
  });

  it('renders RED_VETO verdict with fallback copy when views estimate is unavailable', () => {
    render(<WarRoomVerdictBadge verdict="RED_VETO" estimatedBreakEvenViews={null} locale="en" />);

    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Pause — not profitable');
    expect(status.textContent).toContain('Not enough data to estimate break-even views');
  });

  it('defaults to Vietnamese locale when locale prop is omitted', () => {
    render(<WarRoomVerdictBadge verdict="RED_VETO" estimatedBreakEvenViews={800} />);

    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Tạm dừng — chưa có lãi');
    expect(status.textContent).toContain('~800');
  });

  it('renders INSUFFICIENT_DATA verdict with bilingual labels and neutral slate pill', () => {
    const { rerender } = render(
      <WarRoomVerdictBadge verdict="INSUFFICIENT_DATA" estimatedBreakEvenViews={null} locale="vi" />,
    );
    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Chưa đủ dữ liệu');
    expect(status.textContent).toContain('Chưa đủ dữ liệu ước tính lượt xem hòa vốn');
    expect(status.innerHTML).toContain('bg-slate-500/10');

    rerender(
      <WarRoomVerdictBadge verdict="INSUFFICIENT_DATA" estimatedBreakEvenViews={null} locale="en" />,
    );
    expect(status.textContent).toContain('Insufficient data');
    expect(status.textContent).toContain('Not enough data to estimate break-even views');
  });
});
