import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const mockGetCurrentUser = vi.fn();
const mockCreateServerClient = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: (...args: unknown[]) => mockCreateServerClient(...args),
}));

vi.mock('@/components/operations/customer-operations-view', () => ({
  CustomerOperationsView: (props: {
    locale: string;
    userId: string;
    batchQueue: {
      runningCount: number;
      scheduledCount: number;
      completedCount: number;
      failedCount: number;
      recentJobs: Array<{ id: string; title: string; status: string }>;
    };
    syndication: {
      youtube: { status: string; channelTitle?: string; activeVideosCount: number };
      telegram: { status: string; alertsEnabled: boolean };
    };
    openTicketsCount: number;
    activeProviders: Array<{ name: string }>;
  }) => (
    <div data-testid="ops-view">
      <span data-testid="locale">{props.locale}</span>
      <span data-testid="counts">
        r:{props.batchQueue.runningCount},s:{props.batchQueue.scheduledCount},c:
        {props.batchQueue.completedCount},f:{props.batchQueue.failedCount}
      </span>
      <span data-testid="titles">{props.batchQueue.recentJobs.map((j) => j.title).join('|')}</span>
      <span data-testid="yt">{props.syndication.youtube.status}</span>
      <span data-testid="tg">{props.syndication.telegram.status}</span>
      <span data-testid="tickets">{props.openTicketsCount}</span>
      <span data-testid="providers">{props.activeProviders.map((p) => p.name).join(',')}</span>
    </div>
  ),
}));

import OperationsPage, { generateMetadata } from '../page';

describe('OperationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates Vietnamese and English metadata', async () => {
    await expect(
      generateMetadata({ params: Promise.resolve({ locale: 'vi' }) }),
    ).resolves.toMatchObject({ title: 'Trung tâm Vận hành | Sophia AI' });

    await expect(
      generateMetadata({ params: Promise.resolve({ locale: 'en' }) }),
    ).resolves.toMatchObject({ title: 'Operations Center | Sophia AI' });
  });

  it('redirects unauthenticated users to localized login', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    await expect(
      OperationsPage({ params: Promise.resolve({ locale: 'en' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/en/login');
  });

  it('loads and summarizes jobs, YouTube, Telegram, support tickets, and API keys', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'user-1' });
    mockCreateServerClient.mockReturnValue({
      prepare: vi.fn((sql: string) => ({
        bind: vi.fn(() => ({
          all: vi.fn(async () => {
            if (sql.includes('FROM video_jobs')) {
              return {
                results: [
                  {
                    id: 'job-11111111',
                    status: 'composing',
                    prompt: 'A very long prompt that definitely exceeds forty eight characters in length',
                    created_at: 1700000000000,
                  },
                  {
                    id: 'job-22222222',
                    status: 'scheduled',
                    prompt: 'Short prompt',
                    created_at: 1700000001000,
                  },
                  {
                    id: 'job-33333333',
                    status: 'failed',
                    prompt: '',
                    created_at: 1700000002000,
                  },
                  {
                    id: 'job-44444444',
                    status: 'done',
                    prompt: 'Completed clip',
                    created_at: 1700000003000,
                  },
                ],
              };
            }
            return { results: [{ provider: 'openrouter' }, { provider: 'elevenlabs' }] };
          }),
          first: vi.fn(async () => {
            if (sql.includes('youtube_channel_configs')) {
              return { channel_title: 'My YT Channel', is_active: 1 };
            }
            if (sql.includes('telegram_paired_chats')) {
              return { chat_id: 'chat-99', paired_at: '2026-01-01' };
            }
            return { cnt: 3 };
          }),
        })),
      })),
    });

    const el = await OperationsPage({ params: Promise.resolve({ locale: 'en' }) });
    render(el);

    expect(screen.getByTestId('locale')).toHaveTextContent('en');
    expect(screen.getByTestId('counts')).toHaveTextContent('r:1,s:1,c:1,f:1');
    expect(screen.getByTestId('titles')).toHaveTextContent('Job job-3333');
    expect(screen.getByTestId('titles')).toHaveTextContent('...');
    expect(screen.getByTestId('yt')).toHaveTextContent('connected');
    expect(screen.getByTestId('tg')).toHaveTextContent('connected');
    expect(screen.getByTestId('tickets')).toHaveTextContent('3');
    expect(screen.getByTestId('providers')).toHaveTextContent('openrouter,elevenlabs');
  });

  it('handles idle YouTube config and DB exceptions gracefully', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'user-2' });
    mockCreateServerClient.mockReturnValueOnce({
      prepare: vi.fn((sql: string) => ({
        bind: vi.fn(() => ({
          all: vi.fn(async () => ({ results: [] })),
          first: vi.fn(async () => {
            if (sql.includes('youtube_channel_configs')) {
              return { channel_title: null, is_active: 0 };
            }
            return null;
          }),
        })),
      })),
    });

    const elIdle = await OperationsPage({ params: Promise.resolve({ locale: 'vi' }) });
    const r1 = render(elIdle);
    expect(screen.getByTestId('yt')).toHaveTextContent('idle');
    expect(screen.getByTestId('tg')).toHaveTextContent('not_connected');
    r1.unmount();

    mockCreateServerClient.mockImplementationOnce(() => {
      throw new Error('D1 unavailable');
    });

    const elFallback = await OperationsPage({ params: Promise.resolve({ locale: 'vi' }) });
    render(elFallback);
    expect(screen.getByTestId('counts')).toHaveTextContent('r:0,s:0,c:0,f:0');
    expect(screen.getByTestId('yt')).toHaveTextContent('not_configured');
  });
});
