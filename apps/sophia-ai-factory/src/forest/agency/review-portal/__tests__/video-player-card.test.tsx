import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { VideoReviewPayload } from '@/seed/types/agency-multitenancy';
import { VideoPlayerCard } from '../video-player-card';

const makeReview = (overrides: Partial<VideoReviewPayload> = {}): VideoReviewPayload => ({
  token: 'tok_123',
  subaccountId: 'sub_123',
  videoId: 'vid_1234567890abcdef',
  videoTitle: 'Launch Reel v1',
  videoUrl: 'https://cdn.example.com/reel.mp4',
  status: 'PENDING',
  ...overrides,
});

describe('VideoPlayerCard', () => {
  it('renders video player, pending badge, and decision actions in English', () => {
    const onTimeUpdate = vi.fn();
    const onOpenModal = vi.fn();
    const videoRef = React.createRef<HTMLVideoElement | null>();

    const { container } = render(
      <VideoPlayerCard
        review={makeReview()}
        videoRef={videoRef}
        currentTimeSec={65}
        accentColor="#6366F1"
        isVi={false}
        onTimeUpdate={onTimeUpdate}
        onOpenModal={onOpenModal}
      />,
    );

    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    expect(videoEl?.getAttribute('src')).toBe('https://cdn.example.com/reel.mp4');
    fireEvent.timeUpdate(videoEl as HTMLVideoElement);
    expect(onTimeUpdate).toHaveBeenCalledTimes(1);

    expect(screen.getByText('Launch Reel v1')).toBeDefined();
    expect(screen.getByText('PENDING REVIEW')).toBeDefined();
    expect(screen.getByText('Draft Approval Decision')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Request Changes/i }));
    expect(onOpenModal).toHaveBeenCalledWith('request_changes');

    fireEvent.click(screen.getByRole('button', { name: /Approve Video/i }));
    expect(onOpenModal).toHaveBeenCalledWith('approve');
  });

  it('renders Vietnamese pending labels and decision bar', () => {
    render(
      <VideoPlayerCard
        review={makeReview()}
        videoRef={React.createRef<HTMLVideoElement | null>()}
        currentTimeSec={12}
        accentColor="#6366F1"
        isVi={true}
        onTimeUpdate={vi.fn()}
        onOpenModal={vi.fn()}
      />,
    );

    expect(screen.getByText('CHỜ PHÊ DUYỆT')).toBeDefined();
    expect(screen.getByText('Quyết định phê duyệt bản thảo')).toBeDefined();
    expect(screen.getByRole('button', { name: /Yêu cầu chỉnh sửa/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Phê duyệt Video/i })).toBeDefined();
  });

  it('renders fallback placeholder, default title, and approved badge when videoUrl/title missing', () => {
    const review = makeReview({ status: 'APPROVED', videoUrl: '', videoTitle: '' });
    const { rerender } = render(
      <VideoPlayerCard
        review={review}
        videoRef={React.createRef<HTMLVideoElement | null>()}
        currentTimeSec={0}
        accentColor="#6366F1"
        isVi={false}
        onTimeUpdate={vi.fn()}
        onOpenModal={vi.fn()}
      />,
    );

    expect(screen.getByText('Video preview stream preparing...')).toBeDefined();
    expect(screen.getByText('Draft Campaign Video')).toBeDefined();
    expect(screen.getByText('APPROVED')).toBeDefined();
    expect(screen.queryByText('Draft Approval Decision')).toBeNull();

    rerender(
      <VideoPlayerCard
        review={review}
        videoRef={React.createRef<HTMLVideoElement | null>()}
        currentTimeSec={0}
        accentColor="#6366F1"
        isVi={true}
        onTimeUpdate={vi.fn()}
        onOpenModal={vi.fn()}
      />,
    );

    expect(screen.getByText('Đang chuẩn bị luồng hiển thị video...')).toBeDefined();
    expect(screen.getByText('Bản thảo video truyền thông')).toBeDefined();
    expect(screen.getByText('ĐÃ DUYỆT')).toBeDefined();
  });

  it('renders CHANGES_REQUESTED badge in both locales and hides decision bar when expired', () => {
    const { rerender } = render(
      <VideoPlayerCard
        review={makeReview({ status: 'CHANGES_REQUESTED' })}
        videoRef={React.createRef<HTMLVideoElement | null>()}
        currentTimeSec={5}
        accentColor="#6366F1"
        isVi={false}
        onTimeUpdate={vi.fn()}
        onOpenModal={vi.fn()}
      />,
    );
    expect(screen.getByText('REVISIONS')).toBeDefined();
    expect(screen.queryByText('Draft Approval Decision')).toBeNull();

    rerender(
      <VideoPlayerCard
        review={makeReview({ status: 'CHANGES_REQUESTED' })}
        videoRef={React.createRef<HTMLVideoElement | null>()}
        currentTimeSec={5}
        accentColor="#6366F1"
        isVi={true}
        onTimeUpdate={vi.fn()}
        onOpenModal={vi.fn()}
      />,
    );
    expect(screen.getByText('YÊU CẦU SỬA')).toBeDefined();

    rerender(
      <VideoPlayerCard
        review={makeReview({ status: 'PENDING' })}
        videoRef={React.createRef<HTMLVideoElement | null>()}
        currentTimeSec={5}
        accentColor="#6366F1"
        isVi={false}
        isExpired={true}
        onTimeUpdate={vi.fn()}
        onOpenModal={vi.fn()}
      />,
    );
    expect(screen.queryByText('Draft Approval Decision')).toBeNull();
  });
});
