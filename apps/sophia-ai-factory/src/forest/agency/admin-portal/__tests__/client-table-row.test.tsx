import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { AgencyClientSummary } from '../types';
import { AgencyClientTableRow } from '../client-table-row';

const makeClient = (overrides: Partial<AgencyClientSummary> = {}): AgencyClientSummary => ({
  id: 'sub_001',
  name: 'Acme Studio',
  slug: 'acme-studio',
  status: 'active',
  allocatedMcu: 100,
  usedMcu: 50,
  mcuUtilizationRate: 50,
  portalUrl: 'https://acme.example.com',
  activeCampaignsCount: 3,
  createdAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

function renderRow(
  client: AgencyClientSummary,
  isVi: boolean,
  onOpenQuotaModal = vi.fn(),
  onToggleStatus = vi.fn().mockResolvedValue(undefined),
) {
  return render(
    <table>
      <tbody>
        <AgencyClientTableRow
          client={client}
          isVi={isVi}
          onOpenQuotaModal={onOpenQuotaModal}
          onToggleStatus={onToggleStatus}
        />
      </tbody>
    </table>,
  );
}

describe('AgencyClientTableRow', () => {
  it('renders active normal client in English and triggers quota and suspend callbacks', () => {
    const onOpenQuotaModal = vi.fn();
    const onToggleStatus = vi.fn().mockResolvedValue(undefined);
    const client = makeClient({ status: 'active', mcuUtilizationRate: 50 });

    renderRow(client, false, onOpenQuotaModal, onToggleStatus);

    expect(screen.getByText('Acme Studio')).toBeDefined();
    expect(screen.getByText('sub_001')).toBeDefined();
    expect(screen.getByText('Active')).toBeDefined();
    expect(screen.getByText('50 / 100 MCU')).toBeDefined();
    expect(screen.getByText('(50%)')).toBeDefined();

    fireEvent.click(screen.getByTitle('Reallocate MCU'));
    expect(onOpenQuotaModal).toHaveBeenCalledWith(client);

    fireEvent.click(screen.getByTitle('Suspend client'));
    expect(onToggleStatus).toHaveBeenCalledWith('sub_001', 'suspended');
  });

  it('renders near-limit utilization bar in Vietnamese for active client', () => {
    const client = makeClient({ status: 'active', usedMcu: 85, mcuUtilizationRate: 85 });
    const { container } = renderRow(client, true);

    expect(screen.getByText('Hoạt Động')).toBeDefined();
    expect(screen.getByTitle('Điều chỉnh hạn mức MCU')).toBeDefined();
    expect(screen.getByTitle('Tạm khóa khách hàng')).toBeDefined();
    expect(container.querySelector('.bg-amber-500')).not.toBeNull();
  });

  it('renders suspended exceeded client in both locales and triggers activate callback', () => {
    const onToggleStatus = vi.fn().mockResolvedValue(undefined);
    const client = makeClient({ status: 'suspended', usedMcu: 120, mcuUtilizationRate: 120 });

    const { container, rerender } = renderRow(client, false, vi.fn(), onToggleStatus);

    expect(screen.getByText('Suspended')).toBeDefined();
    const bar = container.querySelector('.bg-rose-500') as HTMLElement | null;
    expect(bar).not.toBeNull();
    expect(bar?.style.width).toBe('100%');

    fireEvent.click(screen.getByTitle('Activate client'));
    expect(onToggleStatus).toHaveBeenCalledWith('sub_001', 'active');

    rerender(
      <table>
        <tbody>
          <AgencyClientTableRow
            client={client}
            isVi={true}
            onOpenQuotaModal={vi.fn()}
            onToggleStatus={onToggleStatus}
          />
        </tbody>
      </table>,
    );

    expect(screen.getByText('Tạm Khóa')).toBeDefined();
    expect(screen.getByTitle('Kích hoạt lại')).toBeDefined();
  });
});
