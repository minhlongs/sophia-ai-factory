import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../creator-royalty-widget', () => ({
  CreatorRoyaltyWidget: ({ vnQrEnabled }: { vnQrEnabled?: boolean }) => (
    <div data-testid="royalty-widget">{String(vnQrEnabled)}</div>
  ),
}));
vi.mock('../creator-template-card', () => ({
  CreatorTemplateCard: ({ template }: { template: { id: string } }) => <div>{template.id}</div>,
}));
vi.mock('../template-submit-modal', () => ({
  TemplateSubmitModal: ({ isOpen }: { isOpen: boolean }) => (
    <div data-testid="submit-modal">{String(isOpen)}</div>
  ),
}));
vi.mock('../marketplace-catalog', () => ({
  MarketplaceCatalog: ({ total }: { total: number }) => <div data-testid="catalog">{total}</div>,
}));
vi.mock('../creator-templates-toolbar', () => ({
  CreatorTemplatesToolbar: ({
    onSelectTab,
    onOpenSubmitModal,
  }: {
    onSelectTab: (tab: 'templates' | 'blueprints') => void;
    onOpenSubmitModal: () => void;
  }) => (
    <div>
      <button onClick={() => onSelectTab('blueprints')}>go-blueprints</button>
      <button onClick={onOpenSubmitModal}>open-submit</button>
    </div>
  ),
  CreatorTemplatesEmptyState: ({ onOpenSubmitModal }: { onOpenSubmitModal: () => void }) => (
    <div data-testid="empty-state">
      <button onClick={onOpenSubmitModal}>empty-submit</button>
    </div>
  ),
}));

import { CreatorTemplatesSection } from '../creator-templates-section';

afterEach(cleanup);

const baseProps = {
  blueprints: [],
  totalBlueprints: 2,
  templates: [],
  totalTemplates: 0,
  page: 1,
  pageSize: 12,
  totalPages: 1,
};

describe('CreatorTemplatesSection', () => {
  it('hides the royalty widget without a user and shows the empty state with default vnQrEnabled=false', () => {
    const { container } = render(<CreatorTemplatesSection {...baseProps} />);

    expect(screen.queryByTestId('royalty-widget')).toBeNull();
    expect(screen.getByTestId('empty-state')).toBeDefined();
    expect(container.querySelector('[data-testid="submit-modal"]')?.textContent).toBe('false');
  });

  it('passes vnQrEnabled through to the royalty widget and renders templates', () => {
    render(
      <CreatorTemplatesSection
        {...baseProps}
        currentUserId="user_1"
        templates={[{ id: 'tpl_1' } as never]}
        totalTemplates={1}
      />,
    );
    expect(screen.getByTestId('royalty-widget').textContent).toBe('false');
    expect(screen.getByText('tpl_1')).toBeDefined();
  });

  it('passes vnQrEnabled=true, switches tabs, and opens the submit modal from both triggers', () => {
    render(
      <CreatorTemplatesSection
        {...baseProps}
        currentUserId="user_1"
        vnQrEnabled
        templates={[{ id: 'tpl_1' } as never]}
      />,
    );
    expect(screen.getByTestId('royalty-widget').textContent).toBe('true');

    fireEvent.click(screen.getByText('go-blueprints'));
    expect(screen.getByTestId('catalog').textContent).toBe('2');

    fireEvent.click(screen.getByText('open-submit'));
    expect(screen.getByTestId('submit-modal').textContent).toBe('true');
  });

  it('opens the submit modal from the empty state', () => {
    render(<CreatorTemplatesSection {...baseProps} />);
    fireEvent.click(screen.getByText('empty-submit'));
    expect(screen.getByTestId('submit-modal').textContent).toBe('true');
  });
});
