import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { GenerateViralCoverThumbnailResult } from '@/forest/actions/viral-thumbnail-actions';

const mockGenerateViralCoverThumbnailAction = vi.fn<
  (input: unknown) => Promise<GenerateViralCoverThumbnailResult>
>();

vi.mock('@/forest/actions/viral-thumbnail-actions', () => ({
  generateViralCoverThumbnailAction: (input: unknown) =>
    mockGenerateViralCoverThumbnailAction(input),
}));

import { ViralCoverThumbnailCard } from '../viral-cover-thumbnail-card';

describe('ViralCoverThumbnailCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders Idle -> Loading -> Success states with 9:16 preview and >= 44px full-res cover link (EN)', async () => {
    let resolveAction!: (value: GenerateViralCoverThumbnailResult) => void;
    mockGenerateViralCoverThumbnailAction.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve;
        }),
    );

    render(
      <ViralCoverThumbnailCard
        productName="Linear App"
        productDomain="linear.app"
        vanityCoupon="LINEAR30"
        locale="en"
      />,
    );

    const generateBtn = screen.getByRole('button', {
      name: /Generate 9:16 Viral Cover \(Flux BYOK\)/i,
    });
    expect(generateBtn.className).toContain('min-h-[44px]');
    expect(screen.getByRole('status').textContent).toContain('BYOK Ready');

    fireEvent.click(generateBtn);

    expect(generateBtn).toHaveProperty('disabled', true);
    expect(generateBtn.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('status').textContent).toContain('Generating');

    resolveAction({
      success: true,
      imageUrl: 'https://v3.fal.media/files/cover/linear-9x16.png',
      provider: 'fal-ai',
      modelId: 'fal-ai/flux/dev',
    });

    const img = await screen.findByRole('img', {
      name: /9:16 viral cover thumbnail for Linear App/i,
    });
    expect(img.getAttribute('src')).toBe('https://v3.fal.media/files/cover/linear-9x16.png');

    const fullResLink = screen.getByRole('link', {
      name: /Open \/ Download Full-Res Cover/i,
    });
    expect(fullResLink.getAttribute('href')).toBe(
      'https://v3.fal.media/files/cover/linear-9x16.png',
    );
    expect(fullResLink.className).toContain('min-h-[44px]');
    expect(screen.getByRole('status').textContent).toContain('9:16 Ready');

    expect(mockGenerateViralCoverThumbnailAction).toHaveBeenCalledWith({
      productName: 'Linear App',
      productDomain: 'linear.app',
      vanityCoupon: 'LINEAR30',
      locale: 'en',
    });
  });

  it('renders inline role="alert" error with BYOK settings hint when fal.ai key is missing (VI)', async () => {
    mockGenerateViralCoverThumbnailAction.mockResolvedValueOnce({
      success: false,
      code: 'BYOK_FAL_KEY_REQUIRED',
      error: 'Vui lòng kết nối khóa BYOK fal.ai tại Cài đặt để tạo ảnh bìa 9:16.',
    });

    render(<ViralCoverThumbnailCard productName="Linear App" locale="vi" />);

    fireEvent.click(
      screen.getByRole('button', { name: /Tạo Ảnh Bìa Viral 9:16 \(Flux BYOK\)/i }),
    );

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Vui lòng kết nối khóa BYOK fal.ai');
    expect(alert.textContent).toContain('BYOK Keys');
    expect(screen.getByRole('status').textContent).toContain('Cần xử lý');
  });

  it('blocks non-https imageUrl returned from action and renders inline role="alert"', async () => {
    mockGenerateViralCoverThumbnailAction.mockResolvedValueOnce({
      success: true,
      imageUrl: 'javascript:alert(1)',
      provider: 'fal-ai',
    });

    render(<ViralCoverThumbnailCard productName="Linear App" locale="en" />);

    fireEvent.click(
      screen.getByRole('button', { name: /Generate 9:16 Viral Cover \(Flux BYOK\)/i }),
    );

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('invalid');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('handles unexpected thrown exceptions and allows regenerating after success', async () => {
    mockGenerateViralCoverThumbnailAction
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce({
        success: true,
        imageUrl: 'https://v3.fal.media/files/cover/retry-1.png',
        provider: 'fal-ai',
      })
      .mockResolvedValueOnce({
        success: true,
        imageUrl: 'https://v3.fal.media/files/cover/retry-2.png',
        provider: 'fal-ai',
      });

    render(<ViralCoverThumbnailCard productName="Notion" locale="en" />);

    fireEvent.click(
      screen.getByRole('button', { name: /Generate 9:16 Viral Cover \(Flux BYOK\)/i }),
    );
    expect(await screen.findByRole('alert')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Generate 9:16 Viral Cover \(Flux BYOK\)/i }),
    );
    const firstImg = await screen.findByRole('img');
    expect(firstImg.getAttribute('src')).toBe('https://v3.fal.media/files/cover/retry-1.png');

    fireEvent.click(screen.getByRole('button', { name: /Regenerate/i }));
    await waitFor(() => {
      expect(screen.getByRole('img').getAttribute('src')).toBe(
        'https://v3.fal.media/files/cover/retry-2.png',
      );
    });
  });

  it('deduplicates rapid double-clicks and discards stale in-flight responses when productName changes', async () => {
    let resolveFirst!: (value: GenerateViralCoverThumbnailResult) => void;
    mockGenerateViralCoverThumbnailAction.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
    );

    const { rerender } = render(
      <ViralCoverThumbnailCard productName="Product Alpha" locale="en" />,
    );

    const btn = screen.getByRole('button', {
      name: /Generate 9:16 Viral Cover \(Flux BYOK\)/i,
    });
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(mockGenerateViralCoverThumbnailAction).toHaveBeenCalledTimes(1);

    rerender(<ViralCoverThumbnailCard productName="Product Beta" locale="en" />);
    expect(screen.getByRole('status').textContent).toContain('BYOK Ready');

    resolveFirst({
      success: true,
      imageUrl: 'https://v3.fal.media/files/cover/stale-alpha.png',
      provider: 'fal-ai',
    });

    await waitFor(() => {
      expect(screen.queryByRole('img')).toBeNull();
      expect(screen.getByRole('status').textContent).toContain('BYOK Ready');
    });
  });

  it('switches to YouTube 16:9 CTR mode, accepts Drop-a-Link productUrl + CTR headline badge, and renders 16:9 preview (VI)', async () => {
    mockGenerateViralCoverThumbnailAction.mockResolvedValueOnce({
      success: true,
      imageUrl: 'https://v3.fal.media/files/cover/yt-16x9.png',
      provider: 'fal-ai',
      format: 'youtube_16x9',
      resolvedDomain: 'cursor.com',
      ctrHeadline: 'Tiết kiệm 3 giờ/ngày với AI',
    });

    render(<ViralCoverThumbnailCard productName="Cursor IDE" locale="vi" />);

    const ytToggle = screen.getByRole('button', {
      name: /Thumbnail YouTube 16:9 \(CTR Cao\)/i,
    });
    expect(ytToggle.className).toContain('min-h-[44px]');
    fireEvent.click(ytToggle);
    expect(ytToggle.getAttribute('aria-pressed')).toBe('true');

    const urlInput = screen.getByLabelText(/Dán Link Sản Phẩm/i);
    fireEvent.change(urlInput, { target: { value: 'https://cursor.com/pricing' } });

    const headlineInput = screen.getByLabelText(/Tiêu đề CTR xem trước/i);
    fireEvent.change(headlineInput, { target: { value: 'Tiết kiệm 3 giờ/ngày với AI' } });

    fireEvent.click(
      screen.getByRole('button', { name: /Tạo Thumbnail YouTube 16:9 \(Flux BYOK\)/i }),
    );

    const img = await screen.findByRole('img', {
      name: /Thumbnail YouTube 16:9 cho Cursor IDE/i,
    });
    expect(img.className).toContain('aspect-[16/9]');
    expect(screen.getByText('Tiết kiệm 3 giờ/ngày với AI')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Sẵn sàng 16:9');

    expect(mockGenerateViralCoverThumbnailAction).toHaveBeenCalledWith({
      productName: 'Cursor IDE',
      productDomain: undefined,
      vanityCoupon: undefined,
      locale: 'vi',
      format: 'youtube_16x9',
      productUrl: 'https://cursor.com/pricing',
      ctrHeadline: 'Tiết kiệm 3 giờ/ngày với AI',
    });

    // Switch back to 9:16 Shorts and verify YouTube ctrHeadline does NOT leak
    mockGenerateViralCoverThumbnailAction.mockResolvedValueOnce({
      success: true,
      imageUrl: 'https://v3.fal.media/files/cover/shorts-9x16.png',
      provider: 'fal-ai',
    });
    fireEvent.click(screen.getByRole('button', { name: /Ảnh Bìa Shorts 9:16/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Tạo Ảnh Bìa Viral 9:16 \(Flux BYOK\)/i }),
    );
    await screen.findByRole('img', { name: /Ảnh bìa viral 9:16 cho Cursor IDE/i });
    expect(screen.queryByText('Tiết kiệm 3 giờ/ngày với AI')).toBeNull();
    expect(mockGenerateViralCoverThumbnailAction).toHaveBeenLastCalledWith({
      productName: 'Cursor IDE',
      productDomain: undefined,
      vanityCoupon: undefined,
      locale: 'vi',
      productUrl: 'https://cursor.com/pricing',
    });
  });
});
