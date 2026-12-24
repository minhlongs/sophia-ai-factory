import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  HYPERFRAMES_STUDIO_PRESETS,
  HyperFramesMotionStudioCard,
  createDefaultHyperFramesConfig,
  exportHyperFramesMotionToMp4,
  extractSpsPpsFromAvcC,
  formatTruncatedFrameTimestamp,
  getHyperFramesPresetById,
  isHyperFramesWebCodecsSupported,
  paintHyperFramesStudioFrame,
  parseCustomFrameCutsJson,
  resolveHyperFramesDimensions,
  resolveHyperFramesStudioPalette,
  type HyperFramesCanvas2DContext,
} from '../index';

function createMockCanvas2dContext() {
  const fillTexts: string[] = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save: vi.fn(),
    restore: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 24 })),
    fillText: vi.fn((text: string) => {
      fillTexts.push(text);
    }),
  };
  return { ctx: ctx as unknown as HyperFramesCanvas2DContext, fillTexts, raw: ctx };
}

function buildValidAvcCDescription(): Uint8Array {
  const sps = Uint8Array.from([0x67, 0x42, 0xe0, 0x28, 0xaa, 0xbb]);
  const pps = Uint8Array.from([0x68, 0xce, 0x38, 0x80]);
  return Uint8Array.from([
    1,
    sps[1]!,
    sps[2]!,
    sps[3]!,
    0xff,
    0xe1,
    0,
    sps.length,
    ...sps,
    1,
    0,
    pps.length,
    ...pps,
  ]);
}

function stubWebCodecsGlobals(options?: {
  readonly supportedCodecs?: readonly string[];
  readonly includeAvcC?: boolean;
  readonly failOnEncode?: boolean;
  readonly simulateBackpressure?: boolean;
  readonly delayFlushMs?: number;
}) {
  const supported = new Set(options?.supportedCodecs ?? ['avc1.42E02A', 'avc1.42E028']);
  const includeAvcC = options?.includeAvcC ?? true;
  const encodeCalls: Array<{ keyFrame: boolean }> = [];
  const createdFrames: Array<{ closed: boolean }> = [];
  const encoderClosed = { count: 0 };

  class MockVideoFrame {
    closed = false;
    constructor(
      public readonly source: unknown,
      public readonly init: { timestamp: number; duration?: number },
    ) {
      createdFrames.push(this);
    }
    close() {
      this.closed = true;
    }
  }

  class MockVideoEncoder {
    state: 'unconfigured' | 'configured' | 'closed' = 'unconfigured';
    encodeQueueSize = options?.simulateBackpressure ? 8 : 0;
    private readonly outputCb: (chunk: unknown, metadata?: unknown) => void;
    private readonly errorCb: (err: Error) => void;
    private frameCounter = 0;

    static async isConfigSupported(cfg: { codec: string }) {
      return { supported: supported.has(cfg.codec) };
    }

    constructor(init: {
      output: (chunk: unknown, metadata?: unknown) => void;
      error: (err: Error) => void;
    }) {
      this.outputCb = init.output;
      this.errorCb = init.error;
    }

    addEventListener(event: string, listener: () => void) {
      if (event === 'dequeue') {
        this.encodeQueueSize = 0;
        queueMicrotask(listener);
      }
    }

    configure() {
      this.state = 'configured';
    }

    encode(_frame: unknown, opts?: { keyFrame?: boolean }) {
      const isKey = Boolean(opts?.keyFrame);
      encodeCalls.push({ keyFrame: isKey });
      if (options?.failOnEncode) {
        this.errorCb(new Error('GPU hardware encoder fault'));
        return;
      }
      const payload = Uint8Array.from([0x00, 0x00, 0x00, 0x02, 0x65, 0x88]);
      const chunk = {
        type: isKey ? 'key' : 'delta',
        byteLength: payload.byteLength,
        copyTo: (dest: Uint8Array) => dest.set(payload),
      };
      const metadata =
        this.frameCounter === 0 && includeAvcC
          ? { decoderConfig: { description: buildValidAvcCDescription() } }
          : undefined;
      this.frameCounter += 1;
      this.outputCb(chunk, metadata);
    }

    async flush() {
      if (options?.delayFlushMs) {
        await new Promise((resolve) => setTimeout(resolve, options.delayFlushMs));
      }
    }

    close() {
      this.state = 'closed';
      encoderClosed.count += 1;
    }
  }

  vi.stubGlobal('VideoEncoder', MockVideoEncoder);
  vi.stubGlobal('VideoFrame', MockVideoFrame);
  return { encodeCalls, createdFrames, encoderClosed };
}

describe('HyperFrames Motion Studio — Presets, Painter & WebCodecs Exporter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('defines all 6 Apache-2.0 presets, exact dimensions, and 6-decimal truncated timestamps', () => {
    expect(HYPERFRAMES_STUDIO_PRESETS).toHaveLength(6);
    expect(resolveHyperFramesDimensions('9:16')).toEqual({ width: 1080, height: 1920 });
    expect(resolveHyperFramesDimensions('16:9')).toEqual({ width: 1920, height: 1080 });

    // Exact 6-decimal truncation rule (never rounded up)
    expect(formatTruncatedFrameTimestamp(83, 30)).toBe('2.766666s');
    expect(formatTruncatedFrameTimestamp(0, 60)).toBe('0.000000s');
    expect(formatTruncatedFrameTimestamp(60, 60)).toBe('1.000000s');
    expect(formatTruncatedFrameTimestamp(Number.NaN, 60)).toBe('0.000000s');

    const enDefault = createDefaultHyperFramesConfig('bar_chart_race_roi', 'en');
    expect(enDefault.aspectRatio).toBe('16:9');
    expect(enDefault.vanityCoupon).toBe('SOPHIA30');
    expect(getHyperFramesPresetById('ai_chat_reveal').id).toBe('ai_chat_reveal');
  });

  it('parses valid GEC Lab frame-cut JSON and rejects malformed payloads', () => {
    expect(parseCustomFrameCutsJson('')).toEqual([]);
    const valid = parseCustomFrameCutsJson(
      '[{"frame": 83, "label": "BEAT CUT"}, {"frame": 120, "timeSec": 2.0}]',
      30,
    );
    expect(valid).toEqual([
      { frame: 83, timeSec: 2.766666, label: 'BEAT CUT' },
      { frame: 120, timeSec: 2, label: 'CUT #2' },
    ]);

    expect(parseCustomFrameCutsJson('{invalid')).toBeNull();
    expect(parseCustomFrameCutsJson('{"frame": 10}')).toBeNull();
    expect(parseCustomFrameCutsJson('[{"label": "missing frame"}]')).toBeNull();
  });

  it('paints all 6 presets, 3 seam transitions, aspect ratios, cut markers, and light/dark palettes', () => {
    const { ctx, fillTexts } = createMockCanvas2dContext();
    const transitions = [
      'camera_dolly_zoom',
      'beat_freeze_cut',
      'chromatic_radial_split',
    ] as const;

    HYPERFRAMES_STUDIO_PRESETS.forEach((preset, idx) => {
      const cfg = createDefaultHyperFramesConfig(preset.id, idx % 2 === 0 ? 'vi' : 'en');
      paintHyperFramesStudioFrame(
        ctx,
        {
          ...cfg,
          seamTransition: transitions[idx % transitions.length]!,
          customFrameCuts: [{ frame: 60, timeSec: 2.0, label: 'BEAT CUT' }],
        },
        2000,
      );
    });

    expect(fillTexts.some((t) => t.includes('CODE: SOPHIA30'))).toBe(true);
    expect(fillTexts.some((t) => t === 'BEAT CUT')).toBe(true);

    // Light theme palette fallback check + WCAG primaryForeground
    document.documentElement.classList.remove('dark');
    document.documentElement.dataset.theme = 'light';
    const lightPalette = resolveHyperFramesStudioPalette();
    expect(lightPalette.background).toBe('#F8F9FC');
    expect(lightPalette.primaryForeground).toBe('#FFFFFF');
    delete document.documentElement.dataset.theme;
  });

  it('extracts SPS/PPS from valid avcC (TypedArray & ArrayBuffer) and returns null for malformed inputs', () => {
    const avcC = buildValidAvcCDescription();
    const valid = extractSpsPpsFromAvcC(avcC);
    expect(valid?.spsNal[0]).toBe(0x67);
    expect(valid?.ppsNal[0]).toBe(0x68);
    expect(extractSpsPpsFromAvcC(avcC.buffer as ArrayBuffer)?.spsNal[0]).toBe(0x67);
    expect(extractSpsPpsFromAvcC(undefined)).toBeNull();
    expect(extractSpsPpsFromAvcC(Uint8Array.from([0, 1, 2]))).toBeNull();
    // numSps = 0
    expect(
      extractSpsPpsFromAvcC(Uint8Array.from([1, 0x42, 0xe0, 0x28, 0xff, 0xe0, 0, 1, 0, 1, 0, 1])),
    ).toBeNull();
    // spsLen = 0
    expect(
      extractSpsPpsFromAvcC(Uint8Array.from([1, 0x42, 0xe0, 0x28, 0xff, 0xe1, 0, 0, 1, 0, 1, 0])),
    ).toBeNull();
    // numPps = 0
    expect(
      extractSpsPpsFromAvcC(Uint8Array.from([1, 0x42, 0xe0, 0x28, 0xff, 0xe1, 0, 1, 0x67, 0, 0, 1])),
    ).toBeNull();
    // ppsLen exceeds buffer
    expect(
      extractSpsPpsFromAvcC(Uint8Array.from([1, 0x42, 0xe0, 0x28, 0xff, 0xe1, 0, 1, 0x67, 1, 0, 9])),
    ).toBeNull();
    // numSps = 2 parses first SPS and advances cleanly to PPS
    const multiSps = Uint8Array.from([
      1, 0x42, 0xe0, 0x28, 0xff, 0xe2,
      0, 2, 0x67, 0x42,
      0, 2, 0x67, 0x4d,
      1, 0, 2, 0x68, 0xce,
    ]);
    const parsedMulti = extractSpsPpsFromAvcC(multiSps);
    expect(parsedMulti?.spsNal).toEqual(Uint8Array.from([0x67, 0x42]));
    expect(parsedMulti?.ppsNal).toEqual(Uint8Array.from([0x68, 0xce]));
  });

  it('paints non-numeric & decimal KPIs and empty headlines safely without throwing', () => {
    const { ctx } = createMockCanvas2dContext();
    const base = createDefaultHyperFramesConfig('apple_money_count', 'en');
    paintHyperFramesStudioFrame(ctx, { ...base, headline: '', kpiMetric: 'FREE' }, Number.NaN);
    paintHyperFramesStudioFrame(
      ctx,
      { ...base, kpiMetric: '4.8x ROAS', vanityCoupon: '', aspectRatio: '16:9' },
      2500,
    );
    expect(ctx.fillRect).toHaveBeenCalled();
  });

  it('exports valid H.264 MP4 via WebCodecs with avcC and baseline SPS/PPS fallback', async () => {
    const mockCanvasCtx = createMockCanvas2dContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      mockCanvasCtx.ctx as unknown as CanvasRenderingContext2D,
    );

    const { encodeCalls, createdFrames, encoderClosed } = stubWebCodecsGlobals({
      supportedCodecs: ['avc1.4D4028'],
      includeAvcC: true,
      simulateBackpressure: true,
    });
    expect(isHyperFramesWebCodecsSupported()).toBe(true);

    const progressMarks: number[] = [];
    const cfg = {
      ...createDefaultHyperFramesConfig('apple_money_count', 'vi'),
      fps: 30 as const,
      durationSec: 4 as const,
    };
    const res = await exportHyperFramesMotionToMp4(cfg, {
      onProgress: (p) => progressMarks.push(p),
    });

    expect(res.codec).toBe('avc1.4D4028');
    expect(res.width).toBe(1080);
    expect(res.height).toBe(1920);
    expect(res.totalFrames).toBe(120);
    expect(res.byteSize).toBeGreaterThan(200);
    expect(res.blob.type).toBe('video/mp4');
    expect(progressMarks.at(-1)).toBe(100);
    // Keyframes every 1 second (frames 0, 30, 60, 90)
    expect(encodeCalls.filter((c) => c.keyFrame)).toHaveLength(4);
    expect(createdFrames).toHaveLength(120);
    expect(createdFrames.every((f) => f.closed)).toBe(true);
    expect(encoderClosed.count).toBe(1);

    // 60fps negotiates H.264 Level 4.2 (avc1.42E02A) + Baseline SPS/PPS fallback when avcC omitted
    stubWebCodecsGlobals({ supportedCodecs: ['avc1.42E02A'], includeAvcC: false });
    const fallbackRes = await exportHyperFramesMotionToMp4({
      ...cfg,
      fps: 60,
      aspectRatio: '16:9',
    });
    expect(fallbackRes.codec).toBe('avc1.42E02A');
    expect(fallbackRes.width).toBe(1920);
    expect(fallbackRes.height).toBe(1080);
    expect(fallbackRes.byteSize).toBeGreaterThan(200);

    // Non-Baseline profile without avcC fails explicitly
    stubWebCodecsGlobals({ supportedCodecs: ['avc1.4D4028'], includeAvcC: false });
    await expect(exportHyperFramesMotionToMp4(cfg)).rejects.toThrow(/Missing avcC/i);
  });

  it('throws clear errors on unsupported WebCodecs, missing H.264 profile, encoder fault, or abort', async () => {
    const cfg = createDefaultHyperFramesConfig('code_terminal_2026', 'en');
    vi.stubGlobal('VideoEncoder', undefined);
    vi.stubGlobal('VideoFrame', undefined);
    expect(isHyperFramesWebCodecsSupported()).toBe(false);
    await expect(exportHyperFramesMotionToMp4(cfg)).rejects.toThrow(/WebCodecs/i);

    stubWebCodecsGlobals({ supportedCodecs: [] });
    await expect(exportHyperFramesMotionToMp4(cfg)).rejects.toThrow(/H\.264/i);

    const mockCanvasCtx = createMockCanvas2dContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      mockCanvasCtx.ctx as unknown as CanvasRenderingContext2D,
    );
    stubWebCodecsGlobals({ failOnEncode: true });
    await expect(exportHyperFramesMotionToMp4(cfg)).rejects.toThrow(/hardware encoder fault/i);

    const controller = new AbortController();
    controller.abort();
    await expect(
      exportHyperFramesMotionToMp4(cfg, { signal: controller.signal }),
    ).rejects.toThrow(/aborted/i);
  });
});

describe('<HyperFramesMotionStudioCard /> — Bilingual UI, Scrubber & 4-State CTA', () => {
  beforeEach(() => {
    const mockCanvasCtx = createMockCanvas2dContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      mockCanvasCtx.ctx as unknown as CanvasRenderingContext2D,
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders bilingual VI and EN labels, switches presets, aspect ratios, fps, duration, inputs, and scrubs frames', () => {
    const { rerender } = render(<HyperFramesMotionStudioCard locale="vi" />);
    expect(screen.getByText(/HyperFrames Motion Studio/i)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Xuất Clip B-Roll MP4 60fps \(\$0\.00 WebCodecs\)/i }),
    ).toBeTruthy();

    // Switch preset to Bar Chart Race ROI (defaults to 16:9)
    fireEvent.click(screen.getByRole('button', { name: /Biểu Đồ Đua ROI/i }));
    const canvas = screen.getByTestId('hyperframes-preview-canvas');
    expect(canvas.getAttribute('width')).toBe('1920');
    expect(canvas.getAttribute('height')).toBe('1080');

    // Switch back to 9:16, 30fps, and 4s duration
    fireEvent.click(screen.getByRole('button', { name: /9:16 Shorts/i }));
    expect(canvas.getAttribute('width')).toBe('1080');
    expect(canvas.getAttribute('height')).toBe('1920');

    fireEvent.click(screen.getByRole('button', { name: /30fps Tiêu chuẩn/i }));
    fireEvent.click(screen.getByRole('button', { name: /^4s$/i }));

    // Edit headline, KPI, coupon, and seam transition
    const headlineInput = screen.getByLabelText(/Tiêu đề chính/i) as HTMLInputElement;
    fireEvent.change(headlineInput, { target: { value: 'Tăng trưởng doanh thu tự động' } });
    expect(headlineInput.value).toBe('Tăng trưởng doanh thu tự động');

    const kpiInput = screen.getByLabelText(/Chỉ số KPI/i) as HTMLInputElement;
    fireEvent.change(kpiInput, { target: { value: '$25,000' } });
    expect(kpiInput.value).toBe('$25,000');

    const couponInput = screen.getByLabelText(/Mã ưu đãi/i) as HTMLInputElement;
    fireEvent.change(couponInput, { target: { value: 'gec50' } });
    expect(couponInput.value).toBe('GEC50');

    const seamSelect = screen.getByLabelText(/Hiệu ứng chuyển cảnh/i) as unknown as HTMLSelectElement;
    fireEvent.change(seamSelect, { target: { value: 'chromatic_radial_split' } });
    expect(seamSelect.value).toBe('chromatic_radial_split');

    const scrubber = screen.getByRole('slider', { name: /Thanh tua khung hình chính xác/i });
    fireEvent.change(scrubber, { target: { value: '83' } });
    expect(screen.getByTestId('hyperframes-frame-readout').textContent).toContain('2.766666s');

    // Invalid vs valid GEC Lab frame-cut JSON
    const cutsInput = screen.getByPlaceholderText(/BEAT CUT/i);
    fireEvent.change(cutsInput, { target: { value: '{bad-json' } });
    expect(screen.getByRole('alert').textContent).toMatch(/JSON mốc cắt không hợp lệ/i);
    fireEvent.change(cutsInput, { target: { value: '[{"frame": 83, "label": "BEAT CUT"}]' } });
    expect(screen.queryByRole('alert')).toBeNull();

    // Re-render in EN locale
    rerender(<HyperFramesMotionStudioCard locale="en" />);
    expect(
      screen.getByRole('button', { name: /Export 30fps B-Roll MP4 \(\$0\.00 WebCodecs\)/i }),
    ).toBeTruthy();
  });

  it('completes Idle -> Loading -> Success export flow and invokes onBrollMp4Exported', async () => {
    stubWebCodecsGlobals({ includeAvcC: true });
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    const createMock = vi.fn(() => 'blob:hyperframes-test-mp4');
    const revokeMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createMock });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeMock });

    const onExported = vi.fn();

    try {
      const { unmount } = render(
        <HyperFramesMotionStudioCard locale="en" onBrollMp4Exported={onExported} />,
      );
      fireEvent.click(screen.getByRole('button', { name: /30fps Standard/i }));
      fireEvent.click(
        screen.getByRole('button', { name: /Export 30fps B-Roll MP4 \(\$0\.00 WebCodecs\)/i }),
      );

      await waitFor(() => {
        expect(screen.getByTestId('hyperframes-export-success')).toBeTruthy();
      });

      const downloadLink = screen.getByRole('link', { name: /Download MP4/i });
      expect(downloadLink.getAttribute('href')).toBe('blob:hyperframes-test-mp4');
      expect(downloadLink.getAttribute('download')).toBe(
        'sophia-hyperframes-apple_money_count-9x16-30fps.mp4',
      );
      expect(onExported).toHaveBeenCalledTimes(1);
      expect(onExported.mock.calls[0]?.[0]?.fps).toBe(30);

      unmount();
      expect(revokeMock).toHaveBeenCalledWith('blob:hyperframes-test-mp4');
    } finally {
      Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: origCreate });
      Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: origRevoke });
    }
  });

  it('renders inline role="alert" when WebCodecs is unsupported, encoder fails, or export is cancelled', async () => {
    vi.stubGlobal('VideoEncoder', undefined);
    vi.stubGlobal('VideoFrame', undefined);

    render(<HyperFramesMotionStudioCard locale="en" />);
    fireEvent.click(
      screen.getByRole('button', { name: /Export 60fps B-Roll MP4 \(\$0\.00 WebCodecs\)/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/WebCodecs.*unavailable/i);
    });

    // Encoder failure path
    stubWebCodecsGlobals({ failOnEncode: true });
    fireEvent.click(
      screen.getByRole('button', { name: /Export 60fps B-Roll MP4 \(\$0\.00 WebCodecs\)/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/GPU hardware encoder fault/i);
    });

    // Cancel in-flight export path
    stubWebCodecsGlobals({ delayFlushMs: 120 });
    fireEvent.click(
      screen.getByRole('button', { name: /Export 60fps B-Roll MP4 \(\$0\.00 WebCodecs\)/i }),
    );
    const cancelBtn = await screen.findByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/cancelled/i);
    });

    // Unmount mid-export does not leak Object URLs
    const origCreate = URL.createObjectURL;
    const createMock = vi.fn(() => 'blob:should-not-be-created');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createMock });
    try {
      stubWebCodecsGlobals({ delayFlushMs: 80 });
      const { unmount } = render(<HyperFramesMotionStudioCard locale="en" />);
      fireEvent.click(
        screen.getAllByRole('button', { name: /Export 60fps B-Roll MP4 \(\$0\.00 WebCodecs\)/i })[1]!,
      );
      unmount();
      await new Promise((resolve) => setTimeout(resolve, 110));
      expect(createMock).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: origCreate });
    }
  });
});
