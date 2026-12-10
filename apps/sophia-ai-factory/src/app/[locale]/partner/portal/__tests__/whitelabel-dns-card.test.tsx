import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WhitelabelDnsCard } from '../whitelabel-dns-card';
import type { PartnerDashboardData } from '@/tree/partners/types';

type WlConfig = PartnerDashboardData['whitelabelConfig'];

describe('WhitelabelDnsCard', () => {
  it('renders unconfigured state in English and Vietnamese when custom_domain is missing', () => {
    const { rerender } = render(
      <WhitelabelDnsCard
        isVi={false}
        wlConfig={null}
        dnsVerifyMsg={null}
        isPending={false}
        onVerifyDns={vi.fn()}
      />,
    );

    expect(screen.getByText('DNS Verification & SSL')).toBeInTheDocument();
    expect(
      screen.getByText('Configure your custom domain first to generate DNS verification instructions.'),
    ).toBeInTheDocument();

    rerender(
      <WhitelabelDnsCard
        isVi
        wlConfig={null}
        dnsVerifyMsg={null}
        isPending={false}
        onVerifyDns={vi.fn()}
      />,
    );

    expect(screen.getByText('Xác Thực DNS Tên Miền')).toBeInTheDocument();
    expect(
      screen.getByText('Vui lòng nhập tên miền tùy chỉnh ở form bên cạnh trước.'),
    ).toBeInTheDocument();
  });

  it('renders DNS verification details for pending SSL, active SSL, and verification message', () => {
    const onVerifyDns = vi.fn();
    const pendingConfig = {
      custom_domain: 'video.agency.io',
      dns_txt_verification_token: null,
      is_ssl_active: false,
    } as unknown as WlConfig;

    const { rerender } = render(
      <WhitelabelDnsCard
        isVi={false}
        wlConfig={pendingConfig}
        dnsVerifyMsg="DNS TXT record found"
        isPending={false}
        onVerifyDns={onVerifyDns}
      />,
    );

    expect(screen.getByText('_sophia-verify.video.agency.io')).toBeInTheDocument();
    expect(screen.getByText('Token pending save')).toBeInTheDocument();
    expect(screen.getByText('Pending DNS')).toBeInTheDocument();
    expect(screen.getByText('DNS TXT record found')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Verify DNS' }));
    expect(onVerifyDns).toHaveBeenCalledTimes(1);

    const activeConfig = {
      custom_domain: 'video.agency.io',
      dns_txt_verification_token: 'tok-xyz-123',
      is_ssl_active: true,
    } as unknown as WlConfig;

    rerender(
      <WhitelabelDnsCard
        isVi
        wlConfig={activeConfig}
        dnsVerifyMsg={null}
        isPending
        onVerifyDns={onVerifyDns}
      />,
    );

    expect(screen.getByText('tok-xyz-123')).toBeInTheDocument();
    expect(screen.getByText('SSL Hoạt Động')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kiểm Tra DNS' })).toBeDisabled();

    rerender(
      <WhitelabelDnsCard
        isVi={false}
        wlConfig={activeConfig}
        dnsVerifyMsg={null}
        isPending={false}
        onVerifyDns={onVerifyDns}
      />,
    );
    expect(screen.getByText('SSL Active')).toBeInTheDocument();

    rerender(
      <WhitelabelDnsCard
        isVi
        wlConfig={pendingConfig}
        dnsVerifyMsg={null}
        isPending={false}
        onVerifyDns={onVerifyDns}
      />,
    );
    expect(screen.getByText('Chờ Xác Thực DNS')).toBeInTheDocument();
  });
});
