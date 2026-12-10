import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CrmConnectorCards } from '../crm-connector-cards';
import type { EnterpriseCrmConfig } from '@/tree/integrations/types';

const CONFIGS: EnterpriseCrmConfig[] = [
  {
    id: 'cfg-sf',
    tenantId: 'org-1',
    provider: 'salesforce',
    apiEndpoint: 'https://sf.example.com/api',
    clientId: null,
    clientSecretEncrypted: null,
    refreshTokenEncrypted: null,
    accessTokenEncrypted: null,
    tokenExpiresAt: null,
    syncDirection: 'outbound',
    isActive: true,
    fieldMapping: {},
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
  },
  {
    id: 'cfg-hs',
    tenantId: 'org-1',
    provider: 'hubspot',
    apiEndpoint: '',
    clientId: null,
    clientSecretEncrypted: null,
    refreshTokenEncrypted: null,
    accessTokenEncrypted: null,
    tokenExpiresAt: null,
    syncDirection: 'inbound',
    isActive: false,
    fieldMapping: {},
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
  },
];

describe('CrmConnectorCards', () => {
  it('renders all 3 CRM providers in English and triggers sync callbacks', () => {
    const onTriggerSync = vi.fn();
    render(
      <CrmConnectorCards
        isVi={false}
        isPending={false}
        configs={CONFIGS}
        onTriggerSync={onTriggerSync}
      />,
    );

    expect(screen.getByText('salesforce')).toBeInTheDocument();
    expect(screen.getByText('hubspot')).toBeInTheDocument();
    expect(screen.getByText('zapier')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getAllByText('Inactive')).toHaveLength(2);
    expect(screen.getByText('https://sf.example.com/api')).toBeInTheDocument();
    expect(screen.getAllByText('Not set')).toHaveLength(2);
    expect(screen.getByText('outbound')).toBeInTheDocument();
    expect(screen.getByText('bidirectional')).toBeInTheDocument();

    const buttons = screen.getAllByRole('button', { name: /Trigger Sync/i });
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);
    fireEvent.click(buttons[2]);
    expect(onTriggerSync).toHaveBeenNthCalledWith(1, 'salesforce');
    expect(onTriggerSync).toHaveBeenNthCalledWith(2, 'hubspot');
    expect(onTriggerSync).toHaveBeenNthCalledWith(3, 'zapier');
  });

  it('renders Vietnamese labels and disables buttons when isPending is true', () => {
    render(
      <CrmConnectorCards
        isVi
        isPending
        configs={CONFIGS}
        onTriggerSync={vi.fn()}
      />,
    );

    expect(screen.getByText('Đang Hoạt Động')).toBeInTheDocument();
    expect(screen.getAllByText('Chưa Kết Nối')).toHaveLength(2);
    expect(screen.getAllByText('Chưa thiết lập')).toHaveLength(2);

    const buttons = screen.getAllByRole('button', { name: /Đồng Bộ Thử/i });
    expect(buttons).toHaveLength(3);
    buttons.forEach((btn) => expect(btn).toBeDisabled());
  });
});
