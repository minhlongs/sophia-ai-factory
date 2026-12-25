import React, { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { VideoStudioUnifiedTabs } from '../video-studio-unified-tabs';
import type { SceneBuilderProject } from '@/components/video-studio/flow-scenebuilder';

let nicheMountCount = 0;
let injectedFlowProject: SceneBuilderProject | undefined;

const mockCreateRepurposeAction = vi.fn();
const mockApproveClipsAction = vi.fn();

vi.mock('@/app/actions/repurpose-action', () => ({
  createRepurposeAction: (...args: unknown[]) => mockCreateRepurposeAction(...args),
  approveClipsAction: (...args: unknown[]) => mockApproveClipsAction(...args),
}));

vi.mock('@/components/niche-studio/niche-studio-view', () => ({
  NicheStudioView: ({
    adoptedContext,
    onOpenFlowNle,
  }: {
    adoptedContext?: { offerId: string; campaignId: string };
    onOpenFlowNle?: (project?: SceneBuilderProject) => void;
  }) => {
    useEffect(() => {
      nicheMountCount += 1;
    }, []);
    return (
      <div
        data-testid="niche-studio-view"
        data-offer={adoptedContext?.offerId ?? ''}
        data-campaign={adoptedContext?.campaignId ?? ''}
      >
        <button type="button" onClick={() => onOpenFlowNle?.(injectedFlowProject)}>
          Open Flow NLE
        </button>
      </div>
    );
  },
}));

vi.mock('@/components/video-studio/flow-scenebuilder', () => ({
  SophiaFlowSceneBuilder: ({
    locale,
    initialProject,
    projectSyncNonce,
  }: {
    locale: 'vi' | 'en';
    initialProject?: SceneBuilderProject;
    projectSyncNonce?: number;
  }) => (
    <div
      data-testid="flow-scene-builder"
      data-locale={locale}
      data-project-id={initialProject?.id ?? ''}
      data-sync-nonce={String(projectSyncNonce ?? 0)}
    />
  ),
}));

vi.mock('@/components/video-studio/heygen-v3-byok-studio', () => ({
  HeygenV3ByokStudio: ({ locale, userTier }: { locale: 'vi' | 'en'; userTier: string }) => (
    <div data-testid="heygen-studio" data-locale={locale} data-tier={userTier} />
  ),
}));

vi.mock('@/components/video/workspace-video-history-panel', () => ({
  WorkspaceVideoHistoryPanel: ({ locale }: { locale: 'vi' | 'en' }) => (
    <div data-testid="video-history-panel" data-locale={locale} />
  ),
}));

describe('VideoStudioUnifiedTabs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ jobs: [] }),
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    nicheMountCount = 0;
    injectedFlowProject = undefined;
  });

  it('defaults to Sun Tzu KOL Factory in Vietnamese and switches across all five tabs', () => {
    render(
      <VideoStudioUnifiedTabs
        locale="vi"
        userTier="MASTER"
        adoptedContext={{ offerId: 'offer-1', campaignId: 'camp-2' }}
      />,
    );

    const tablist = screen.getByRole('tablist', { name: 'Chế độ Video Studio' });
    expect(tablist).toBeTruthy();

    const nicheView = screen.getByTestId('niche-studio-view');
    expect(nicheView.getAttribute('data-offer')).toBe('offer-1');
    expect(nicheView.getAttribute('data-campaign')).toBe('camp-2');

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    // Switch to Tab 2: ZAi Sovereign Command Cockpit (/zai-atoz & 18 MCP)
    fireEvent.click(tabs[1]);
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('zai-sovereign-command-cockpit')).toBeTruthy();

    // Switch via NicheStudioView callback to Flow NLE (Tab 3)
    fireEvent.click(tabs[0]);
    fireEvent.click(screen.getByText('Open Flow NLE'));
    expect(screen.getByTestId('flow-scene-builder').getAttribute('data-locale')).toBe('vi');
    expect(screen.getByTestId('hyperframes-preview-canvas')).toBeTruthy();
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');

    // Switch to Tab 4: 9:16 Shorts Clipper & 3-Hook Matrix
    fireEvent.click(tabs[3]);
    expect(screen.getByTestId('shorts-clipper-matrix-panel').getAttribute('data-locale')).toBe('vi');
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');

    // Switch to Tab 5: Legacy HeyGen Quick Studio
    fireEvent.click(tabs[4]);
    expect(screen.getByTestId('heygen-studio').getAttribute('data-tier')).toBe('MASTER');
    expect(screen.getByTestId('video-history-panel').getAttribute('data-locale')).toBe('vi');
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');

    // Switch back to Sun Tzu default tab
    fireEvent.click(tabs[0]);
    expect(screen.getByTestId('niche-studio-view')).toBeTruthy();
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('renders English labels across all five tabs when locale is en', () => {
    render(<VideoStudioUnifiedTabs locale="en" userTier="PREMIUM" />);

    expect(screen.getByRole('tablist', { name: 'Video Studio Mode' })).toBeTruthy();
    expect(screen.getByText('8-Node Sun Tzu KOL Factory (Default)')).toBeTruthy();
    expect(screen.getByText('ZAi Command Brain · /zai-atoz & 18 MCP')).toBeTruthy();
    expect(screen.getByText('Sophia Flow & Cinema NLE (60fps GPU)')).toBeTruthy();
    expect(screen.getByText('9:16 Shorts Clipper & 3-Hook Matrix')).toBeTruthy();
    expect(screen.getByText('Legacy Optional: HeyGen Quick Studio')).toBeTruthy();
  });

  it('keeps NicheStudioView mounted across tab switches and forwards SceneBuilderProject handoff to Flow NLE', () => {
    injectedFlowProject = {
      id: 'niche-plan-42',
    } as SceneBuilderProject;

    render(<VideoStudioUnifiedTabs locale="en" userTier="MASTER" />);

    expect(nicheMountCount).toBe(1);
    const tabs = screen.getAllByRole('tab');
    const nicheContainer = screen.getByTestId('niche-studio-view').parentElement as HTMLElement;
    expect(nicheContainer.hidden).toBe(false);

    fireEvent.click(screen.getByText('Open Flow NLE'));
    expect(nicheMountCount).toBe(1);
    expect(nicheContainer.hidden).toBe(true);

    const flowBuilder = screen.getByTestId('flow-scene-builder');
    expect(flowBuilder.getAttribute('data-project-id')).toBe('niche-plan-42');
    expect(flowBuilder.getAttribute('data-sync-nonce')).toBe('1');
    expect((flowBuilder.parentElement as HTMLElement).hidden).toBe(false);

    fireEvent.click(tabs[0]);
    expect(nicheMountCount).toBe(1);
    expect(nicheContainer.hidden).toBe(false);
    expect((flowBuilder.parentElement as HTMLElement).hidden).toBe(true);
  });

  it('Tab 3 updates 3-hook matrix live and executes 4-state Shorts Clipper flow in vi and en', async () => {
    mockCreateRepurposeAction
      .mockResolvedValueOnce({ success: false, error: 'SSRF_BLOCKED: Blocked scheme "http:"' })
      .mockResolvedValueOnce({ success: true, data: { jobId: 'job_999' } });
    mockApproveClipsAction.mockResolvedValue({ success: true, data: { approved: 1 } });

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes('jobId=job_999')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            job: { id: 'job_999', status: 'clips_ready', total_clips: 1 },
            clips: [
              {
                id: 'clip_01',
                job_id: 'job_999',
                clip_index: 0,
                start_ms: 2000,
                end_ms: 19000,
                score: 95,
                title: 'Viral Opening Moment',
                status: 'pending',
                output_video_id: null,
                created_at: '2026-12-23T00:00:00.000Z',
              },
            ],
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          jobs: [
            {
              id: 'job_999',
              user_id: 'user_1',
              source_video_id: 'https://cdn.example.com/demo.mp4',
              status: 'clips_ready',
              clip_manifest: null,
              total_clips: 1,
              completed_clips: 0,
              created_at: '2026-12-23T00:00:00.000Z',
            },
          ],
        }),
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<VideoStudioUnifiedTabs locale="en" userTier="MASTER" />);
    const tabs = screen.getAllByRole('tab');
    fireEvent.click(tabs[3]);

    // 3-Hook Matrix live calculation & BYOK economics
    expect(screen.getByTestId('hook-card-h1')).toBeTruthy();
    expect(screen.getByTestId('hook-card-h2')).toBeTruthy();
    expect(screen.getByTestId('hook-card-h3')).toBeTruthy();
    expect(screen.getByTestId('matrix-economics-summary').textContent).toContain('$0.99');
    expect(screen.getByTestId('matrix-economics-summary').textContent).toContain('$0.61');
    expect(screen.getByTestId('matrix-economics-summary').textContent).toContain('38%');

    const subIdInput = screen.getByLabelText('Base Affiliate SubID');
    fireEvent.change(subIdInput, { target: { value: 'offer_x' } });
    expect(screen.getByText('sub_id=offer_x_h1_pain')).toBeTruthy();
    expect(screen.getByText('sub_id=offer_x_h2_vs')).toBeTruthy();
    expect(screen.getByText('sub_id=offer_x_h3_proof')).toBeTruthy();

    // Error state on blank submit
    const submitBtn = screen.getByRole('button', { name: 'Analyze & Extract 9:16 Highlights' });
    fireEvent.click(submitBtn);
    expect(screen.getByRole('alert').textContent).toContain('Enter a public HTTPS MP4 URL');

    // Error state on SSRF-blocked URL
    const sourceInput = screen.getByLabelText('Public HTTPS 16:9 MP4 URL or Workspace Video ID');
    fireEvent.change(sourceInput, { target: { value: 'http://127.0.0.1/bad.mp4' } });
    fireEvent.click(submitBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('SSRF_BLOCKED');
    });

    // Success state + inspect clips + approve 9:16 render
    fireEvent.change(sourceInput, { target: { value: 'https://cdn.example.com/demo.mp4' } });
    fireEvent.click(submitBtn);
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('job_999');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Inspect clips' }));
    await waitFor(() => {
      expect(screen.getByText('Viral Opening Moment')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Approve & Render 9:16 MP4' }));
    await waitFor(() => {
      expect(mockApproveClipsAction).toHaveBeenCalledWith('job_999', ['clip_01']);
      expect(screen.getByText(/Queued 1 clip/)).toBeTruthy();
    });
  });

  it('Tab 3 supports Vietnamese locale matrix editing, PiP toggle, copy buttons, and refresh jobs', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<VideoStudioUnifiedTabs locale="vi" userTier="MASTER" />);
    const tabs = screen.getAllByRole('tab');
    fireEvent.click(tabs[3]);

    fireEvent.change(screen.getByLabelText('Tên sản phẩm'), { target: { value: 'Sophia Pro' } });
    fireEvent.change(screen.getByLabelText('Số đo / kết quả đã xác thực'), {
      target: { value: 'giảm 60% thời gian dựng' },
    });
    fireEvent.change(screen.getByLabelText('Nỗi đau cốt lõi của người mua'), {
      target: { value: 'tự cắt video từng cảnh' },
    });
    fireEvent.change(screen.getByLabelText('Công cụ / cách cũ bị thay thế'), {
      target: { value: 'app cắt tay' },
    });
    fireEvent.change(screen.getByLabelText('Mã giảm giá (Vanity Coupon)'), {
      target: { value: 'VIP30' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'PiP góc dưới phải' }));
    expect(screen.getByText(/PiP góc dưới phải \(demo toàn màn hình/)).toBeTruthy();

    const copyScriptButtons = screen.getAllByRole('button', { name: 'Chép kịch bản' });
    fireEvent.click(copyScriptButtons[0]);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Đã chép kịch bản' })).toBeTruthy();
    });

    const copySubIdButtons = screen.getAllByRole('button', { name: 'Chép SubID' });
    fireEvent.click(copySubIdButtons[0]);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Đã chép SubID' })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Làm mới danh sách job' }));
    await waitFor(() => {
      expect(screen.getByText('Chưa có job cắt clip nào trong workspace.')).toBeTruthy();
    });
  });
});
