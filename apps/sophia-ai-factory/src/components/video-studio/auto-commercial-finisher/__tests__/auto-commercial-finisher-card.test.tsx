import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  AutoCommercialFinisherCard,
  type AutoCommercialFinisherInput,
  type CommercialMasterExporterFn,
} from '../index';

const EN_INPUT: AutoCommercialFinisherInput = {
  runId: 'run-card-en-01',
  cloudVideoUrl: 'https://cdn.sophia.test/cloud-en.mp4',
  productName: 'Linear Pro',
  vanityCoupon: 'SOPHIA30',
  locale: 'en',
};

const VI_INPUT: AutoCommercialFinisherInput = {
  runId: 'run-card-vi-02',
  cloudVideoUrl: 'https://cdn.sophia.test/cloud-vi.mp4',
  productName: 'Notion AI',
  vanityCoupon: 'GIAM30',
  locale: 'vi',
};

describe('AutoCommercialFinisherCard & useAutoCommercialWebCodecs', () => {
  let blobCounter = 0;
  let origCreateObjectUrl: typeof URL.createObjectURL | undefined;
  let origRevokeObjectUrl: typeof URL.revokeObjectURL | undefined;
  let createObjectUrlMock: ReturnType<typeof vi.fn>;
  let revokeObjectUrlMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    blobCounter = 0;
    origCreateObjectUrl = URL.createObjectURL;
    origRevokeObjectUrl = URL.revokeObjectURL;
    createObjectUrlMock = vi.fn(() => `blob:https://aff.mekongmind.com/master-${++blobCounter}`);
    revokeObjectUrlMock = vi.fn();
    URL.createObjectURL = createObjectUrlMock as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = revokeObjectUrlMock as unknown as typeof URL.revokeObjectURL;
  });

  afterEach(() => {
    cleanup();
    if (origCreateObjectUrl) URL.createObjectURL = origCreateObjectUrl;
    if (origRevokeObjectUrl) URL.revokeObjectURL = origRevokeObjectUrl;
  });

  it('renders idle state when autoRunOnReady=false and enforces min-h-[44px] touch targets', () => {
    const exporter: CommercialMasterExporterFn = vi.fn();
    render(
      <AutoCommercialFinisherCard
        input={EN_INPUT}
        autoRunOnReady={false}
        exporter={exporter}
        isWebCodecsSupported={() => true}
      />,
    );

    expect(screen.getByRole('status').textContent).toContain('Ready to Master');
    expect(exporter).not.toHaveBeenCalled();

    for (const btn of screen.getAllByRole('button')) {
      expect(btn.className).toContain('min-h-[44px]');
    }
    const downloadLink = screen.getByRole('link', { name: /Download Raw Cloud MP4/i });
    expect(downloadLink.className).toContain('min-h-[44px]');
  });

  it('shows bilingual VI mastering -> completed states and revokes Blob URLs cleanly on re-master & unmount', async () => {
    let resolveFirst!: (value: Awaited<ReturnType<CommercialMasterExporterFn>>) => void;
    const exporter: CommercialMasterExporterFn = vi
      .fn()
      .mockImplementationOnce(
        (_ir, opts) =>
          new Promise((resolve) => {
            opts?.onProgress?.(45);
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce({
        blob: new Blob(['mp4-second'], { type: 'video/mp4' }),
        byteSize: 2_048_000,
        durationSec: 21.5,
        width: 1080,
        height: 1920,
        fps: 30,
        sfxEventsMixed: 3,
      });

    const { unmount } = render(
      <AutoCommercialFinisherCard
        input={VI_INPUT}
        exporter={exporter}
        isWebCodecsSupported={() => true}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'Đang tự động hậu kỳ MP4 Thương mại 4 lớp',
      );
      expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('45');
    });

    resolveFirst({
      blob: new Blob(['mp4-first'], { type: 'video/mp4' }),
      byteSize: 1_536_000,
      durationSec: 21.5,
      width: 1080,
      height: 1920,
      fps: 30,
      sfxEventsMixed: 3,
    });

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('MP4 Thương Mại 4 Lớp Đã Sẵn Sàng');
    });

    const downloadLink = screen.getByRole('link', {
      name: /Tải MP4 Thương Mại Đa Lớp \(1080×1920\)/i,
    });
    expect(downloadLink.getAttribute('href')).toBe('blob:https://aff.mekongmind.com/master-1');

    // Toggle to 60/40 Split-Screen triggers re-master and revokes previous Blob URL
    fireEvent.click(screen.getByRole('button', { name: 'Chia Đôi 60/40' }));
    await waitFor(() => {
      expect(downloadLink.getAttribute('href')).toBe('blob:https://aff.mekongmind.com/master-2');
    });
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:https://aff.mekongmind.com/master-1');

    unmount();
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:https://aff.mekongmind.com/master-2');
  });

  it('falls back gracefully to Cloud MP4 when WebCodecs is unavailable or exporter throws', async () => {
    render(
      <AutoCommercialFinisherCard
        input={EN_INPUT}
        isWebCodecsSupported={() => false}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Browser GPU finishing is unavailable',
      );
    });
    const fallbackLink = screen.getByRole('link', { name: /Download Raw Cloud MP4/i });
    expect(fallbackLink.getAttribute('href')).toBe(EN_INPUT.cloudVideoUrl);

    cleanup();

    const failingExporter: CommercialMasterExporterFn = vi
      .fn()
      .mockRejectedValue(new Error('SecurityError: tainted canvas'));
    render(
      <AutoCommercialFinisherCard
        input={EN_INPUT}
        exporter={failingExporter}
        isWebCodecsSupported={() => true}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Cloud MP4 Fallback Active');
    });
  });
});
