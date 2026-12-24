import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AiProducerSuiteCard } from '../index';
import { VIDEO_BRAND_TEMPLATE_PRESETS } from '@/tree/video/ai-producer';

const mockSaveTemplateAction = vi.fn();

vi.mock('@/forest/actions/video-brand-template-actions', () => ({
  saveWorkspaceVideoBrandTemplateAction: (...args: unknown[]) => mockSaveTemplateAction(...args),
}));

describe('AiProducerSuiteCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSaveTemplateAction.mockResolvedValue({
      success: true,
      template: VIDEO_BRAND_TEMPLATE_PRESETS.suntzu_imperial_gold,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Vietnamese studio controls, enforces min-h-[44px] touch targets, and applies compiled plan', () => {
    const onApplyPlan = vi.fn();
    render(<AiProducerSuiteCard locale="vi" defaultCoupon="SOPHIA20" onApplyPlan={onApplyPlan} />);

    expect(screen.getByText(/AI Producer — Chỉ Đạo Dựng Hội Thoại/i)).toBeTruthy();
    expect(screen.getByText('Podcast Ấm Phòng Thu')).toBeTruthy();
    expect(screen.getByText('Khử Ồn Quay Điện Thoại')).toBeTruthy();
    expect(screen.getByText('Chuẩn Phát Sóng Sắc Nét')).toBeTruthy();

    for (const btn of screen.getAllByRole('button')) {
      expect(btn.className).toContain('min-h-[44px]');
    }

    fireEvent.click(screen.getByRole('button', { name: 'Flash Coupon' }));
    const textarea = screen.getByLabelText('Lệnh dựng video') as HTMLTextAreaElement;
    fireEvent.change(textarea, {
      target: {
        value: 'Cắt bỏ ờ à, bật lọc âm phòng thu -14 LUFS và khóa mã VOICE22',
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng kế hoạch dựng' }));
    expect(onApplyPlan).toHaveBeenCalledTimes(1);
    expect(onApplyPlan.mock.calls[0]?.[0]).toMatchObject({
      stripFillerWords: true,
      lockedCoupon: 'VOICE22',
    });
    expect(screen.getByRole('status').textContent).toContain('Đã áp dụng');
  });

  it('renders English controls, toggles Enhance Speech profiles, and shows 4-state async save feedback', async () => {
    let resolveSave!: (value: unknown) => void;
    mockSaveTemplateAction.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    );

    render(<AiProducerSuiteCard locale="en" />);

    expect(screen.getByText(/Conversational Edit Director/i)).toBeTruthy();

    // Switch speech profile and toggle off/on
    const noisyBtn = screen.getByRole('button', { name: 'Noisy Phone Rescue' });
    fireEvent.click(noisyBtn);
    expect(noisyBtn.getAttribute('aria-pressed')).toBe('true');

    const toggleSwitch = screen.getByRole('switch');
    expect(toggleSwitch.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(toggleSwitch);
    expect(toggleSwitch.getAttribute('aria-checked')).toBe('false');
    expect((noisyBtn as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(toggleSwitch);
    expect(toggleSwitch.getAttribute('aria-checked')).toBe('true');

    // Select brand preset and save -> loading -> success
    fireEvent.click(screen.getByRole('button', { name: 'Sun Tzu Imperial Gold' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save brand template' }));

    expect(screen.getByRole('button', { name: 'Saving...' })).toBeTruthy();

    resolveSave({
      success: true,
      template: VIDEO_BRAND_TEMPLATE_PRESETS.suntzu_imperial_gold,
    });

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Brand template saved to workspace.');
    });
    expect(mockSaveTemplateAction).toHaveBeenCalledWith(
      expect.objectContaining({
        templateId: 'suntzu_imperial_gold',
        defaultEnhanceSpeech: true,
      }),
    );
  });

  it('renders inline role="alert" error when save action fails or rejects', async () => {
    mockSaveTemplateAction.mockResolvedValueOnce({
      success: false,
      error: 'STORAGE_ERROR',
      code: 'STORAGE_ERROR',
    });

    render(<AiProducerSuiteCard locale="en" />);

    fireEvent.click(screen.getByRole('button', { name: 'Save brand template' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Unable to save brand template.');
    });

    mockSaveTemplateAction.mockRejectedValueOnce(new Error('network error'));
    fireEvent.click(screen.getByRole('button', { name: 'Save brand template' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Unable to save brand template.');
    });
  });
});
