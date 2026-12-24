import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { HandoverVideoPreview } from '../handover-video-preview';

vi.mock('@/components/video-studio/auto-commercial-finisher', () => ({
  AutoCommercialFinisherCard: ({ input }: { input: { runId: string } }) => (
    <div data-testid="auto-commercial-finisher-stub">finisher:{input.runId}</div>
  ),
}));

vi.mock('../viral-cover-thumbnail-card', () => ({
  ViralCoverThumbnailCard: ({ productName }: { productName: string }) => (
    <div data-testid="viral-cover-stub">cover:{productName}</div>
  ),
}));

vi.mock('../pinned-comment-copy-card', () => ({
  PinnedCommentCopyCard: ({ productName }: { productName: string }) => (
    <div data-testid="pinned-comment-stub">comment:{productName}</div>
  ),
}));

const VALID_VIDEO_URL = 'https://v3.fal.media/files/demo/handover-ready.mp4';

describe('HandoverVideoPreview — Pro Handover Toolbar integration', () => {
  it('mounts XML/SRT bar, AI Reframe 4-aspect selector, and Geo-Prime Scheduler alongside existing cards in VI', () => {
    render(
      <HandoverVideoPreview
        videoUrl={VALID_VIDEO_URL}
        shouldPoll={false}
        locale="vi"
        runId="run_vi_1"
        productName="Linear App"
        scriptText="Tự động hóa video affiliate nhanh hơn gấp mười lần"
        wordTimings={[
          { word: 'Tự', startSec: 0, endSec: 0.4 },
          { word: 'động', startSec: 0.4, endSec: 0.8 },
        ]}
        durationSec={21}
      />,
    );

    // Existing cards preserved 100%
    expect(screen.getByTestId('auto-commercial-finisher-stub')).toBeTruthy();
    expect(screen.getByTestId('viral-cover-stub')).toBeTruthy();
    expect(screen.getByTestId('pinned-comment-stub')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Tải Video MP4/i })).toBeTruthy();

    // New Pro Handover Toolbar components mounted
    expect(screen.getByRole('button', { name: /Xuất Premiere \/ DaVinci \(\.fcpxml\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Xuất CapCut \(\.json\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tải Phụ đề \(\.srt\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: '16:9 YouTube' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Sao chép Lịch Giờ Vàng & Bộ Đăng Đa Kênh/i })).toBeTruthy();

    // Switching aspect ratio in AI Reframe syncs to ProXmlAndSrtExportBar badge
    fireEvent.click(screen.getByRole('button', { name: '16:9 YouTube' }));
    expect(screen.getByText(/16:9 · \$0\.00 COGS/i)).toBeTruthy();
  });

  it('mounts Pro Handover Toolbar in EN and surfaces Auto-Schedule CTA when channelId is provided', () => {
    render(
      <HandoverVideoPreview
        videoUrl={VALID_VIDEO_URL}
        shouldPoll={false}
        locale="en"
        runId="run_en_1"
        videoId="vid_en_1"
        channelId="ch_yt_en"
        productName="Notion AI"
        durationSec={24}
      />,
    );

    expect(screen.getByRole('button', { name: /Export Premiere \/ DaVinci \(\.fcpxml\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Auto-Schedule Prime Time/i })).toBeTruthy();
  });

  it('renders waiting state without Pro Handover Toolbar when videoUrl is null or unsafe', () => {
    const { rerender } = render(
      <HandoverVideoPreview
        videoUrl="javascript:alert(1)"
        shouldPoll
        locale="en"
        runId="run_wait"
        productName="Linear App"
      />,
    );

    expect(screen.getByText(/Rendering De-AI 30fps Sun Tzu MP4/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Export Premiere/i })).toBeNull();

    rerender(
      <HandoverVideoPreview
        videoUrl={null}
        shouldPoll={false}
        locale="vi"
        runId="run_idle_vi"
        productName="Linear App"
      />,
    );
    expect(screen.getByText(/Duyệt & Render MP4 Ngay/i)).toBeTruthy();
  });
});
