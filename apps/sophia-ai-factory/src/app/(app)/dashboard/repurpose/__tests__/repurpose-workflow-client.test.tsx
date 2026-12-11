import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const mocks = vi.hoisted(() => ({
  createRepurposeAction: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, string>) =>
    params ? `${key}:${JSON.stringify(params)}` : key,
}));

vi.mock('@/app/actions/repurpose-action', () => ({
  createRepurposeAction: mocks.createRepurposeAction,
}));

vi.mock('sonner', () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

import { RepurposeWorkflowClient } from '../RepurposeWorkflowClient';

describe('RepurposeWorkflowClient (B3 Pre-Wiring)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          jobs: [
            {
              id: 'job_new_1',
              sourceVideoId: 'vid_123',
              userId: 'u_1',
              status: 'pending',
              createdAt: 1700000000,
              updatedAt: 1700000000,
            },
          ],
        }),
      }),
    );
  });

  it('shows inline role="alert" on empty input without calling server action', () => {
    render(<RepurposeWorkflowClient jobs={[]} userId="u_1" />);
    fireEvent.click(screen.getByRole('button', { name: 'create' }));
    expect(screen.getByRole('alert').textContent).toContain('enter_video_id');
    expect(mocks.createRepurposeAction).not.toHaveBeenCalled();
  });

  it('submits via createRepurposeAction, shows role="status" success, and refreshes jobs', async () => {
    mocks.createRepurposeAction.mockResolvedValueOnce({
      success: true,
      data: { jobId: 'job_new_1' },
    });

    render(<RepurposeWorkflowClient jobs={[]} userId="u_1" />);
    fireEvent.change(screen.getByPlaceholderText('video_id_placeholder'), {
      target: { value: 'vid_123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'create' }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('job_created:{"id":"job_new_1"}');
    });
    expect(mocks.createRepurposeAction).toHaveBeenCalledWith('vid_123');
    expect(screen.getByText('vid_123')).toBeTruthy();
  });

  it('shows inline role="alert" when createRepurposeAction fails', async () => {
    mocks.createRepurposeAction.mockResolvedValueOnce({
      success: false,
      error: 'Quota exceeded',
    });

    render(<RepurposeWorkflowClient jobs={[]} userId="u_1" />);
    fireEvent.change(screen.getByPlaceholderText('video_id_placeholder'), {
      target: { value: 'vid_err' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'create' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Quota exceeded');
    });
  });
});
