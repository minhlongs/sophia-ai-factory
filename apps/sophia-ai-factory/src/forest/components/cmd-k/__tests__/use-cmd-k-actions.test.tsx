import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { useCmdKActions } from '../use-cmd-k-actions';

const mockPush = vi.fn();

vi.mock('@/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

function Harness({ isAdmin, open }: { isAdmin: boolean; open: boolean }) {
  const actions = useCmdKActions({ isAdmin, open });
  return (
    <div data-testid="action-ids">{actions.map((a) => a.id).join(',')}</div>
  );
}

describe('useCmdKActions — admin fetch gating and state reset', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('issues zero dynamic fetches for non-admin users when opened', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ items: [{ id: 's1', sop_name: 'SOP' }], missions: [{ id: 'm1', command: 'Cmd' }] }),
    } as Response);

    try {
      render(<Harness isAdmin={false} open />);
      expect(fetchSpy).not.toHaveBeenCalled();
      const ids = screen.getByTestId('action-ids').textContent ?? '';
      expect(ids).toContain('page:/video-studio');
      expect(ids).not.toContain('sop:run:');
      expect(ids).not.toContain('mission:');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('fetches dynamic SOPs/missions for admins and clears them when isAdmin flips to false', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/v1/sop/installations')) {
        return { ok: true, json: async () => ({ items: [{ id: 's1', sop_name: 'Daily Audit' }] }) } as Response;
      }
      return { ok: true, json: async () => ({ missions: [{ id: 'm1', command: 'Check queue' }] }) } as Response;
    });

    try {
      const { rerender } = render(<Harness isAdmin open />);
      await waitFor(() => {
        expect(screen.getByTestId('action-ids').textContent).toContain('sop:run:s1');
        expect(screen.getByTestId('action-ids').textContent).toContain('mission:m1');
      });
      expect(fetchSpy).toHaveBeenCalledTimes(2);

      rerender(<Harness isAdmin={false} open />);
      await waitFor(() => {
        const ids = screen.getByTestId('action-ids').textContent ?? '';
        expect(ids).not.toContain('sop:run:s1');
        expect(ids).not.toContain('mission:m1');
      });
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('skips fetching when closed, reuses 30s cache on reopen, and tolerates failed fetches', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    } as Response).mockRejectedValueOnce(new Error('network down'));

    try {
      const { rerender } = render(<Harness isAdmin open={false} />);
      expect(fetchSpy).not.toHaveBeenCalled();

      rerender(<Harness isAdmin open />);
      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(2);
      });

      // Reopen within 30s hits cache without re-fetching
      rerender(<Harness isAdmin open={false} />);
      rerender(<Harness isAdmin open />);
      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(2);
      });
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
