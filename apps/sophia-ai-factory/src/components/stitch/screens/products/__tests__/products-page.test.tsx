import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ProductsPage, { CANONICAL_TIER_PRODUCTS } from '../products-page';

vi.mock('@/components/stitch', () => ({
  DashboardLayout: ({
    title,
    subtitle,
    actions,
    children,
  }: {
    title: string;
    subtitle?: string;
    actions?: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
      <div data-testid="layout-actions">{actions}</div>
      <div>{children}</div>
    </div>
  ),
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));

vi.mock('../products-catalog-sections', () => ({
  ProductsGrid: ({ products }: { products: Array<{ id: string; name: string }> }) => (
    <div data-testid="products-grid">
      {products.map((p) => (
        <span key={p.id}>{p.name}</span>
      ))}
    </div>
  ),
  ProductsTableSection: ({ products }: { products: Array<{ id: string }> }) => (
    <div data-testid="products-table-count">{products.length}</div>
  ),
}));

describe('ProductsPage', () => {
  it('removes the dead Add Product button and renders a truthful read-only catalog badge', () => {
    render(<ProductsPage />);

    expect(screen.queryByRole('button', { name: /add product/i })).toBeNull();
    const badge = screen.getByTestId('products-catalog-readonly-badge');
    expect(badge.textContent).toContain('read-only');
  });

  it('filters canonical tier products by search query', () => {
    render(<ProductsPage />);

    expect(screen.getByTestId('products-table-count').textContent).toBe(
      String(CANONICAL_TIER_PRODUCTS.length),
    );

    const searchInput = screen.getByPlaceholderText('Search products...');
    fireEvent.change(searchInput, { target: { value: 'Perpetual' } });

    expect(screen.getByTestId('products-table-count').textContent).toBe('1');
  });
});
