import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const flags = vi.hoisted(() => ({ isVnPaymentRailsEnabled: vi.fn() }));

vi.mock('@/seed/config/flags', () => ({
  isVnPaymentRailsEnabled: flags.isVnPaymentRailsEnabled,
}));

vi.mock('../creator-studio-client', () => ({
  CreatorStudioClient: ({ locale, vnQrEnabled }: { locale: string; vnQrEnabled: boolean }) => (
    <div data-testid="creator-studio-client">{`${locale}:${String(vnQrEnabled)}`}</div>
  ),
}));

import CreatorStudioPage from '../page';

describe('CreatorStudioPage', () => {
  afterEach(cleanup);

  it('passes vi locale and enabled flag when VN rails are on', async () => {
    flags.isVnPaymentRailsEnabled.mockReturnValue(true);

    render(await CreatorStudioPage({ params: Promise.resolve({ locale: 'vi' }) }));

    expect(screen.getByTestId('creator-studio-client').textContent).toBe('vi:true');
  });

  it('maps non-vi locales to en and passes disabled flag when VN rails are off', async () => {
    flags.isVnPaymentRailsEnabled.mockReturnValue(false);

    render(await CreatorStudioPage({ params: Promise.resolve({ locale: 'fr' }) }));

    expect(screen.getByTestId('creator-studio-client').textContent).toBe('en:false');
  });
});
