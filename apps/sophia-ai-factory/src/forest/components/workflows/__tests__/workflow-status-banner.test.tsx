import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WorkflowStatusBanner } from '../workflow-status-banner';

describe('WorkflowStatusBanner', () => {
  it('renders completed status with check_circle icon in English and Vietnamese', () => {
    const { rerender } = render(<WorkflowStatusBanner status="completed" locale="en" />);
    expect(screen.getByText('Completed')).toBeDefined();
    expect(screen.getByText('check_circle')).toBeDefined();
    expect(screen.queryByText('progress_activity')).toBeNull();

    rerender(<WorkflowStatusBanner status="completed" locale="vi" />);
    expect(screen.getByText('Hoàn thành')).toBeDefined();
    expect(screen.getByText('check_circle')).toBeDefined();
  });

  it('renders failed status with cancel icon in English and Vietnamese', () => {
    const { rerender } = render(<WorkflowStatusBanner status="failed" locale="en" />);
    expect(screen.getByText('Failed')).toBeDefined();
    expect(screen.getByText('cancel')).toBeDefined();

    rerender(<WorkflowStatusBanner status="failed" locale="vi" />);
    expect(screen.getByText('Thất bại')).toBeDefined();
    expect(screen.getByText('cancel')).toBeDefined();
  });

  it('renders running status with spinner icon in English and Vietnamese', () => {
    const { rerender } = render(<WorkflowStatusBanner status="running" locale="en" />);
    expect(screen.getByText('Running')).toBeDefined();
    expect(screen.getByText('progress_activity')).toBeDefined();
    expect(screen.queryByText('check_circle')).toBeNull();
    expect(screen.queryByText('cancel')).toBeNull();

    rerender(<WorkflowStatusBanner status="running" locale="vi" />);
    expect(screen.getByText('Đang chạy')).toBeDefined();
    expect(screen.getByText('progress_activity')).toBeDefined();
  });

  it('falls back to queued label without spinner or terminal icon for unknown status', () => {
    const { rerender } = render(<WorkflowStatusBanner status="queued" locale="en" />);
    expect(screen.getByText('Queued')).toBeDefined();
    expect(screen.queryByText('progress_activity')).toBeNull();
    expect(screen.queryByText('check_circle')).toBeNull();
    expect(screen.queryByText('cancel')).toBeNull();

    rerender(<WorkflowStatusBanner status="pending" locale="vi" />);
    expect(screen.getByText('Chờ xử lý')).toBeDefined();
  });
});
