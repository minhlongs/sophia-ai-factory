import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { DeliverablesGrid } from '../deliverables-grid';
import { getDeliverablesCatalog } from '../deliverables-catalog';

afterEach(cleanup);

describe('DeliverablesGrid', () => {
  it('hides the PayOS deliverable by default (VN rails on standby)', () => {
    render(<DeliverablesGrid />);

    const expected = getDeliverablesCatalog(false).length;
    expect(screen.getByText(`${expected} / ${expected} Deliverables Verified`)).toBeDefined();
    expect(screen.queryByText('ID: payos')).toBeNull();
  });

  it('shows the PayOS deliverable when VN rails are enabled', () => {
    render(<DeliverablesGrid vnRailsEnabled />);

    expect(screen.getByText('ID: payos')).toBeDefined();
    const expected = getDeliverablesCatalog(true).length;
    expect(screen.getByText(`${expected} / ${expected} Deliverables Verified`)).toBeDefined();
  });
});
