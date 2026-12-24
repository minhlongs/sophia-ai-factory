import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  AiReframeMultiAspectBar,
  OneClickPrimeTimeSchedulerCard,
  ProXmlAndSrtExportBar,
} from '../index';

const VALID_VIDEO_URL = 'https://v3.fal.media/files/demo/pro-handover-video.mp4';
const FIXED_NOW_UNIX_SEC = 1_767_225_600; // 2026-01-01T00:00:00Z

describe('ProXmlAndSrtExportBar', () => {
  const createObjectURLMock = vi.fn(() => 'blob:mock-url');
  const revokeObjectURLMock = vi.fn();
  const anchorClickMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURLMock,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectURLMock,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(anchorClickMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders 3 min-h-[44px] export buttons in VI and triggers instant Blob downloads', () => {
    render(
      <ProXmlAndSrtExportBar
        runId="run_15d"
        productName="Linear App"
        videoUrl={VALID_VIDEO_URL}
        durationSec={18}
        scriptText="Automate affiliate videos faster with Sophia AI Factory"
        locale="vi"
      />,
    );

    const xmlBtn = screen.getByRole('button', { name: /Xuất Premiere \/ DaVinci \(\.fcpxml\)/i });
    const capcutBtn = screen.getByRole('button', { name: /Xuất CapCut \(\.json\)/i });
    const srtBtn = screen.getByRole('button', { name: /Tải Phụ đề \(\.srt\)/i });

    expect(xmlBtn.className).toContain('min-h-[44px]');
    expect(capcutBtn.className).toContain('min-h-[44px]');
    expect(srtBtn.className).toContain('min-h-[44px]');

    fireEvent.click(xmlBtn);
    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
    expect(anchorClickMock).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:mock-url');
    expect(screen.getByText(/Đã tải \.fcpxml/i)).toBeTruthy();

    fireEvent.click(capcutBtn);
    expect(screen.getByText(/Đã tải CapCut \.json/i)).toBeTruthy();

    fireEvent.click(srtBtn);
    expect(screen.getByText(/Đã tải \.srt/i)).toBeTruthy();
  });

  it('renders EN copy and shows inline role="alert" when videoUrl fails HTTPS validation', () => {
    render(
      <ProXmlAndSrtExportBar
        runId="run_bad"
        productName="Linear App"
        videoUrl="http://127.0.0.1/unsafe.mp4"
        locale="en"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Export Premiere \/ DaVinci/i }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Unable to export NLE file');
  });

  it('downloads fallback SRT when neither scriptText nor wordTimings are provided', () => {
    render(
      <ProXmlAndSrtExportBar
        runId="run_empty_srt"
        productName="Notion AI"
        videoUrl={VALID_VIDEO_URL}
        locale="en"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Download Subtitles \(\.srt\)/i }));
    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Downloaded \.srt/i)).toBeTruthy();
  });
});

describe('AiReframeMultiAspectBar', () => {
  const writeTextMock = vi.fn<(text: string) => Promise<void>>();
  const createObjectURLMock = vi.fn(() => 'blob:reframe-url');
  const revokeObjectURLMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    writeTextMock.mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURLMock,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectURLMock,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('switches across all 4 aspects and layout modes in VI, exports FCPXML, and copies filter', async () => {
    render(
      <AiReframeMultiAspectBar
        runId="run_reframe"
        productName="Linear App"
        videoUrl={VALID_VIDEO_URL}
        locale="vi"
      />,
    );

    expect(screen.getByRole('status').textContent).toContain('1080×1920');

    // Switch to 16:9 YouTube
    const ytBtn = screen.getByRole('button', { name: '16:9 YouTube' });
    expect(ytBtn.className).toContain('min-h-[44px]');
    fireEvent.click(ytBtn);
    expect(screen.getByRole('status').textContent).toContain('1920×1080');

    // Switch to 1:1 X/LinkedIn
    fireEvent.click(screen.getByRole('button', { name: '1:1 X/LinkedIn' }));
    expect(screen.getByRole('status').textContent).toContain('1080×1080');

    // Switch to 4:5 IG/FB Feed
    fireEvent.click(screen.getByRole('button', { name: '4:5 IG/FB Feed' }));
    expect(screen.getByRole('status').textContent).toContain('1080×1350');

    // On 4:5, 60/40 split toggle is disabled and auto-speaker-center is active
    const splitBtn = screen.getByRole('button', { name: /Chia đôi 60\/40 Giao diện \+ KOL/i });
    expect((splitBtn as HTMLButtonElement).disabled).toBe(true);

    // Export reframed FCPXML
    fireEvent.click(screen.getByRole('button', { name: /Xuất FCPXML Reframe \(4:5\)/i }));
    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Đã xuất FCPXML \(4:5\)/i)).toBeTruthy();

    // Copy FFmpeg filter
    fireEvent.click(screen.getByRole('button', { name: /Sao chép Bộ lọc Reframe/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('scale=1080:1350'));
      expect(screen.getByText(/Đã sao chép Bộ lọc Reframe/i)).toBeTruthy();
    });

    // Switch back to 9:16 and toggle layout modes both ways
    fireEvent.click(screen.getByRole('button', { name: '9:16 Shorts/TikTok' }));
    expect((splitBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Bám Chủ Thể Giữa Khung/i }));
    fireEvent.click(splitBtn);
  });

  it('renders EN copy and shows role="alert" when clipboard rejects or export URL is invalid', async () => {
    writeTextMock.mockRejectedValueOnce(new Error('Clipboard blocked'));

    render(
      <AiReframeMultiAspectBar
        runId="run_err"
        productName="Linear App"
        videoUrl="http://localhost/bad.mp4"
        locale="en"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Copy Reframe Filter/i }));
    expect((await screen.findByRole('alert')).textContent).toContain('Clipboard blocked');

    fireEvent.click(screen.getByRole('button', { name: /Export Reframed FCPXML/i }));
    expect(screen.getByRole('alert').textContent).toContain('INVALID_MEDIA_URL');
  });
});

describe('OneClickPrimeTimeSchedulerCard', () => {
  const writeTextMock = vi.fn<(text: string) => Promise<void>>();
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    writeTextMock.mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('displays staggered YouTube (+0p), TikTok (+32p), Reels (+64p) and copies pack when no channelId', async () => {
    render(
      <OneClickPrimeTimeSchedulerCard
        runId="run_sched_1"
        productName="Linear App"
        trackedUrl="https://aff.mekongmind.com/c/linear"
        vanityCoupon="LIN30"
        locale="vi"
        nowUnixSec={FIXED_NOW_UNIX_SEC}
      />,
    );

    expect(screen.getByText('+0p')).toBeTruthy();
    expect(screen.getByText('+32p')).toBeTruthy();
    expect(screen.getByText('+64p')).toBeTruthy();

    const copyBtn = screen.getByRole('button', {
      name: /Sao chép Lịch Giờ Vàng & Bộ Đăng Đa Kênh/i,
    });
    expect(copyBtn.className).toContain('min-h-[44px]');

    fireEvent.click(copyBtn);
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('YouTube Shorts (+0p)'));
      expect(screen.getByText(/Đã sao chép Lịch Giờ Vàng/i)).toBeTruthy();
    });
  });

  it('calls POST /api/publish/quick-schedule when channelId is connected and handles success & error', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'pub_1', status: 'scheduled' }),
    });

    render(
      <OneClickPrimeTimeSchedulerCard
        runId="run_sched_2"
        videoId="vid_99"
        channelId="ch_yt_1"
        productName="Linear App"
        trackedUrl="https://aff.mekongmind.com/c/linear"
        locale="en"
        nowUnixSec={FIXED_NOW_UNIX_SEC}
      />,
    );

    const scheduleBtn = screen.getByRole('button', { name: /Auto-Schedule Prime Time/i });
    fireEvent.click(scheduleBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/publish/quick-schedule',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(screen.getByText(/Scheduled for prime window/i)).toBeTruthy();
    });

    // Error state on server failure
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'CHANNEL_NOT_FOUND', message: 'Channel disconnected' }),
    });

    fireEvent.click(screen.getByRole('button', { name: /Auto-Schedule Prime Time/i }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Channel disconnected');
  });

  it('surfaces inline role="alert" when clipboard fails in unconnected mode', async () => {
    writeTextMock.mockRejectedValueOnce(new Error('Denied'));

    render(
      <OneClickPrimeTimeSchedulerCard
        runId="run_sched_err"
        productName="Linear App"
        locale="en"
        nowUnixSec={FIXED_NOW_UNIX_SEC}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Copy Prime Schedule/i }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Clipboard access blocked');
  });

  it('handles network rejection in connected channel mode and VI copy error fallback', async () => {
    fetchMock.mockRejectedValueOnce(new Error('Offline'));

    render(
      <OneClickPrimeTimeSchedulerCard
        runId="run_sched_net"
        channelId="ch_vi_1"
        productName="Linear App"
        trackedUrl="not-a-valid-url"
        vanityCoupon="VI30"
        locale="vi"
        nowUnixSec={FIXED_NOW_UNIX_SEC}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Lên Lịch Giờ Vàng Tự Động/i }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Lỗi kết nối');
  });

  it('copies EN multi-channel pack with coupon when no channelId is connected', async () => {
    render(
      <OneClickPrimeTimeSchedulerCard
        runId="run_sched_en_copy"
        productName="Notion AI"
        trackedUrl="https://aff.mekongmind.com/c/notion"
        vanityCoupon="NOTION20"
        locale="en"
        nowUnixSec={FIXED_NOW_UNIX_SEC}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Copy Prime Schedule/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('YouTube Shorts (+0m)'));
      expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('Code: NOTION20'));
      expect(screen.getByText(/Copied Geo-Prime Schedule/i)).toBeTruthy();
    });
  });
});
