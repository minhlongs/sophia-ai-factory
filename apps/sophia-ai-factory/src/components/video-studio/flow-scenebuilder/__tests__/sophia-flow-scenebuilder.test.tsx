import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as recorderModule from '@/components/video-studio/hybrid-screen-recorder';
import {
  KARAOKE_SAFE_MAX_WIDTH,
  SophiaFlowSceneBuilder,
  computeSpringCameraState,
  createStarterAffiliateFlowProject,
  exportSceneBuilderProjectToMp4,
  extractSpsPpsFromAvcC,
  paintSceneBuilderFrame,
  resolveActiveBeat,
  resolveEffectiveKolMode,
  wrapKaraokeWordsToSafeWidth,
  type SceneCanvas2DContext,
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
    rect: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    drawImage: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 26 })),
    fillText: vi.fn((text: string) => {
      fillTexts.push(text);
    }),
  };
  return { ctx: ctx as unknown as SceneCanvas2DContext, fillTexts, raw: ctx };
}

describe('SophiaFlowSceneBuilder — Core Math, Painter & Exporter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('builds the 21.5s 5-beat starter affiliate flow project in VI and EN', () => {
    const viProj = createStarterAffiliateFlowProject('vi');
    const enProj = createStarterAffiliateFlowProject('en');

    expect(viProj.durationMs).toBe(21_500);
    expect(viProj.beats).toHaveLength(5);
    expect(viProj.focalClicks).toHaveLength(3);
    expect(viProj.couponCode).toBe('SOPHIA30');
    expect(viProj.ingredients.kolIdentityLocked).toBe(true);
    expect(viProj.captions.length).toBeGreaterThan(20);

    expect(enProj.beats[0]?.phase).toBe('hook');
    expect(enProj.beats[4]?.phase).toBe('cta_toast');
    expect(resolveEffectiveKolMode(enProj.beats[0]!, 'split_bottom_40')).toBe('fullscreen_cutback');
    expect(resolveEffectiveKolMode(enProj.beats[2]!, 'split_bottom_40')).toBe('split_bottom_40');
    expect(resolveEffectiveKolMode(enProj.beats[4]!, 'pip_bottom_right')).toBe('fullscreen_cutback');
  });

  it('computes damped-spring 1.85x zoom on focal clicks and resets when idle', () => {
    const proj = createStarterAffiliateFlowProject('en');
    const idle = computeSpringCameraState(proj.focalClicks, 500);
    expect(idle.scale).toBe(1);
    expect(idle.activeClick).toBeNull();

    const hold = computeSpringCameraState(proj.focalClicks, 7600);
    expect(hold.scale).toBeCloseTo(1.85, 2);
    expect(hold.activeClick?.id).toBe('click-1-connect');

    const rampOut = computeSpringCameraState(proj.focalClicks, 9000);
    expect(rampOut.scale).toBeGreaterThan(1);
    expect(rampOut.scale).toBeLessThan(1.85);
  });

  it('wraps karaoke words strictly inside 840px safe width with 0% horizontal clipping', () => {
    const words = [
      'Đừng',
      'đốt',
      'tiền',
      'quảng',
      'cáo',
      'nữa',
      'chuyển',
      'sang',
      'video',
      'affiliate',
      'tự',
      'động',
    ].map((word, idx) => ({ word, startMs: idx * 200, endMs: (idx + 1) * 200 }));

    const lines = wrapKaraokeWordsToSafeWidth(
      words,
      (w) => w.length * 42,
      KARAOKE_SAFE_MAX_WIDTH,
      18,
    );

    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(line.totalWidth).toBeLessThanOrEqual(KARAOKE_SAFE_MAX_WIDTH);
    }
    expect(lines.reduce((acc, l) => acc + l.words.length, 0)).toBe(words.length);
  });

  it('paints all 5 beats across PiP, Split-Screen, and live video sources', () => {
    const proj = createStarterAffiliateFlowProject('vi');
    const { ctx, fillTexts, raw } = createMockCanvas2dContext();

    // Beat 1: Hook (fullscreen KOL)
    paintSceneBuilderFrame(ctx, proj, 1000);
    // Beat 3: Micro-demo PiP with active spring zoom click
    paintSceneBuilderFrame(ctx, proj, 7600);
    // Beat 4: Floating ROI pill in Split-Screen 60/40
    paintSceneBuilderFrame(ctx, { ...proj, kolLayoutPreference: 'split_bottom_40' }, 16_500);
    // Beat 5: Sliding Coupon Toast
    paintSceneBuilderFrame(ctx, proj, 19_800);

    // Live <video> source branch
    const fakeVideo = {
      readyState: 4,
      videoWidth: 1920,
      videoHeight: 1080,
    } as unknown as HTMLVideoElement;
    paintSceneBuilderFrame(ctx, proj, 8000, { screenVideo: fakeVideo });

    expect(raw.drawImage).toHaveBeenCalledTimes(1);
    expect(fillTexts.some((t) => t.includes('CODE: SOPHIA30'))).toBe(true);
    expect(fillTexts.some((t) => t.includes('$0.00'))).toBe(true);
    expect(resolveActiveBeat(proj, 21_500).phase).toBe('cta_toast');
  });

  it('extracts SPS/PPS from valid avcC box and rejects malformed input', () => {
    const validAvcC = Uint8Array.from([
      1, 0x64, 0x00, 0x28, 0xff, 0xe1, 0x00, 0x04, 0x67, 0x64, 0x00, 0x28, 0x01, 0x00, 0x03, 0x68,
      0xee, 0x3c,
    ]);
    const parsed = extractSpsPpsFromAvcC(validAvcC);
    expect(parsed?.spsNal).toEqual(Uint8Array.from([0x67, 0x64, 0x00, 0x28]));
    expect(parsed?.ppsNal).toEqual(Uint8Array.from([0x68, 0xee, 0x3c]));
    expect(extractSpsPpsFromAvcC(Uint8Array.from([0, 1, 2]))).toBeNull();
    expect(extractSpsPpsFromAvcC(undefined)).toBeNull();
  });

  it('exports deterministic MP4 via pure_js_fallback when VideoEncoder is unavailable', async () => {
    const proj = createStarterAffiliateFlowProject('en');
    const progressEvents: number[] = [];

    const result = await exportSceneBuilderProjectToMp4(proj, {
      onProgress: (pct) => progressEvents.push(pct),
    });

    expect(result.backend).toBe('pure_js_fallback');
    expect(result.byteSize).toBeGreaterThan(200);
    expect(result.blob.type).toBe('video/mp4');
    expect(progressEvents[0]).toBe(5);
    expect(progressEvents[progressEvents.length - 1]).toBe(100);
  });

  it('aborts MP4 export immediately when AbortSignal is already aborted', async () => {
    const proj = createStarterAffiliateFlowProject('en');
    const controller = new AbortController();
    controller.abort();

    await expect(
      exportSceneBuilderProjectToMp4(proj, { signal: controller.signal }),
    ).rejects.toThrow(/aborted/i);
  });

  it('uses webcodecs_gpu path when VideoEncoder + AudioEncoder are available', async () => {
    const proj = {
      ...createStarterAffiliateFlowProject('en'),
      durationMs: 200,
      fps: 10,
      width: 320,
      height: 576,
    };
    const { ctx } = createMockCanvas2dContext();
    const fakeAvcC = Uint8Array.from([
      1, 0x42, 0xc0, 0x1f, 0xff, 0xe1, 0x00, 0x04, 0x67, 0x42, 0xc0, 0x1f, 0x01, 0x00, 0x03, 0x68,
      0xce, 0x38,
    ]);

    class FakeOffscreenCanvas {
      constructor(public width: number, public height: number) {}
      getContext() {
        return ctx;
      }
    }
    class FakeVideoFrame {
      close = vi.fn();
    }
    class FakeAudioData {
      close = vi.fn();
    }
    class FakeVideoEncoder {
      static isConfigSupported = vi.fn(async () => ({ supported: true }));
      private cb: (chunk: { byteLength: number; type: string; copyTo: (d: Uint8Array) => void }, meta?: { decoderConfig?: { description?: Uint8Array } }) => void;
      constructor(init: { output: FakeVideoEncoder['cb'] }) {
        this.cb = init.output;
      }
      configure = vi.fn();
      encode = vi.fn(() => {
        this.cb(
          {
            byteLength: 8,
            type: 'key',
            copyTo: (dest) => dest.set([0, 0, 0, 4, 0x65, 1, 2, 3]),
          },
          { decoderConfig: { description: fakeAvcC } },
        );
      });
      flush = vi.fn(async () => {});
      close = vi.fn();
    }
    class FakeAudioEncoder {
      static isConfigSupported = vi.fn(async () => ({ supported: true }));
      private cb: (chunk: { byteLength: number; copyTo: (d: Uint8Array) => void }) => void;
      constructor(init: { output: FakeAudioEncoder['cb'] }) {
        this.cb = init.output;
      }
      configure = vi.fn();
      encode = vi.fn(() => {
        this.cb({ byteLength: 4, copyTo: (dest) => dest.set([0xde, 0x04, 0x00, 0x26]) });
      });
      flush = vi.fn(async () => {});
      close = vi.fn();
    }

    vi.stubGlobal('OffscreenCanvas', FakeOffscreenCanvas);
    vi.stubGlobal('VideoFrame', FakeVideoFrame);
    vi.stubGlobal('VideoEncoder', FakeVideoEncoder);
    vi.stubGlobal('AudioData', FakeAudioData);
    vi.stubGlobal('AudioEncoder', FakeAudioEncoder);

    const res = await exportSceneBuilderProjectToMp4(proj);
    expect(res.backend).toBe('webcodecs_gpu');
    expect(res.byteSize).toBeGreaterThan(200);
    expect(res.width).toBe(320);
    expect(res.height).toBe(576);
  });

  it('covers canvas math edge cases, light theme palette, and WebCodecs fallback branches', async () => {
    const emptyProj = { ...createStarterAffiliateFlowProject('en'), beats: [] };
    expect(resolveActiveBeat(emptyProj, 500).id).toBe('fallback-beat');
    expect(wrapKaraokeWordsToSafeWidth([], () => 10)).toEqual([]);

    const rampIn = computeSpringCameraState(createStarterAffiliateFlowProject('en').focalClicks, 7100);
    expect(rampIn.scale).toBeGreaterThan(1);
    expect(rampIn.scale).toBeLessThanOrEqual(1.85);

    document.documentElement.dataset.theme = 'light';
    document.documentElement.classList.remove('dark');
    const { ctx } = createMockCanvas2dContext();
    paintSceneBuilderFrame(ctx, createStarterAffiliateFlowProject('vi'), 16_000);
    delete document.documentElement.dataset.theme;

    // Unsupported WebCodecs VideoEncoder gracefully falls back to pure_js_fallback
    class UnsupportedVideoEncoder {
      static isConfigSupported = vi.fn(async () => ({ supported: false }));
    }
    vi.stubGlobal('VideoEncoder', UnsupportedVideoEncoder);
    vi.stubGlobal('VideoFrame', class {});
    const fallbackRes = await exportSceneBuilderProjectToMp4(createStarterAffiliateFlowProject('vi'));
    expect(fallbackRes.backend).toBe('pure_js_fallback');
  });
});

describe('SophiaFlowSceneBuilder — Interactive UI Component', () => {
  beforeEach(() => {
    const { ctx } = createMockCanvas2dContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:local-scenebuilder-test'),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders bilingual Vietnamese and English studios with $0.00 COGS badge', () => {
    const { unmount } = render(<SophiaFlowSceneBuilder locale="vi" />);
    expect(screen.getByText('Sophia Flow SceneBuilder')).toBeTruthy();
    expect(screen.getByText('$0.00 Server · 0B R2')).toBeTruthy();
    expect(screen.getByText('Quay màn hình Tab SaaS 10s')).toBeTruthy();
    unmount();

    render(<SophiaFlowSceneBuilder locale="en" />);
    expect(screen.getByText('$0.00 COGS · 0B R2')).toBeTruthy();
    expect(screen.getByText('Record Live SaaS Tab (10s)')).toBeTruthy();
  });

  it('switches KOL layout between Split-Screen 60/40 (default) and Floating PiP', () => {
    render(<SophiaFlowSceneBuilder locale="en" />);
    const pipBtn = screen.getByRole('button', { name: /Floating PiP/i });
    const splitBtn = screen.getByRole('button', { name: /Split-Screen 60\/40/i });

    expect(splitBtn.getAttribute('aria-pressed')).toBe('true');
    expect(pipBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(pipBtn);
    expect(pipBtn.getAttribute('aria-pressed')).toBe('true');
    expect(splitBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(splitBtn);
    expect(splitBtn.getAttribute('aria-pressed')).toBe('true');
    expect(pipBtn.getAttribute('aria-pressed')).toBe('false');
  });

  it('switches conversion archetypes and demo speed while preserving uploaded local video', () => {
    render(<SophiaFlowSceneBuilder locale="en" />);

    // Default speed is 1.65x and default archetype is 60/40 Live SaaS Workflow
    const speed165 = screen.getByRole('button', { name: '1.65x' });
    const speed185 = screen.getByRole('button', { name: '1.85x' });
    expect(speed165.getAttribute('aria-pressed')).toBe('true');

    // Attach local MP4 file first
    const fileInput = screen.getByLabelText('Choose local MP4/WebM file');
    const localFile = new File(['mp4-bytes'], 'captured-demo.mp4', { type: 'video/mp4' });
    fireEvent.change(fileInput, { target: { files: [localFile] } });
    expect(screen.getByText('captured-demo.mp4')).toBeTruthy();

    // Switch to Zero-Hype B2B Feature (20s) archetype (PiP + 1.5x)
    const b2bPresetBtn = screen.getByRole('button', { name: /Zero-Hype B2B Feature/i });
    fireEvent.click(b2bPresetBtn);
    expect(b2bPresetBtn.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: '1.5x' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Floating PiP/i }).getAttribute('aria-pressed')).toBe('true');
    // Local file is preserved across preset switches
    expect(screen.getByText('captured-demo.mp4')).toBeTruthy();

    // Switch demo speed manually to 1.85x
    fireEvent.click(speed185);
    expect(speed185.getAttribute('aria-pressed')).toBe('true');
    expect(speed165.getAttribute('aria-pressed')).toBe('false');
  });

  it('supports inline editing of Hook Badge, Coupon Code, Beat Title & Script, and Timeline Scrubbing', () => {
    render(<SophiaFlowSceneBuilder locale="en" />);

    const hookInput = screen.getByLabelText('Persistent Top Hook Badge') as HTMLInputElement;
    fireEvent.change(hookInput, { target: { value: 'NEW AFFILIATE HOOK' } });
    expect(hookInput.value).toBe('NEW AFFILIATE HOOK');

    const couponInput = screen.getByLabelText('Sliding Coupon Toast (final 3s)') as HTMLInputElement;
    fireEvent.change(couponInput, { target: { value: 'VIP50' } });
    expect(couponInput.value).toBe('VIP50');

    const scrubber = screen.getByLabelText('Timeline playhead scrubber') as HTMLInputElement;
    fireEvent.change(scrubber, { target: { value: '7000' } });
    expect(screen.getByText('Beat 3/5')).toBeTruthy();

    const beatTitle = screen.getByLabelText('Active Beat Title') as HTMLInputElement;
    fireEvent.change(beatTitle, { target: { value: 'Custom 3-Click Demo' } });
    expect(beatTitle.value).toBe('Custom 3-Click Demo');

    const scriptArea = screen.getByLabelText('Active Beat Script & Karaoke Line') as HTMLTextAreaElement;
    fireEvent.change(scriptArea, { target: { value: 'Fast three word demo.' } });
    expect(scriptArea.value).toBe('Fast three word demo.');
  });

  it('handles local MP4 file selection, live tab recording, and export MP4 fallback cleanly', async () => {
    vi.spyOn(recorderModule, 'startScreenCaptureWithClickLog').mockRejectedValueOnce(
      new Error('Permission denied by user'),
    );

    render(<SophiaFlowSceneBuilder locale="en" />);

    // 1. Live tab record error state renders inline role="alert"
    fireEvent.click(screen.getByRole('button', { name: /Record Live SaaS Tab/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Permission denied by user');
    });

    // 2. Local MP4 file dropzone sets local object URL without uploading
    const fileInput = screen.getByLabelText('Choose local MP4/WebM file');
    const localFile = new File(['mp4-bytes'], 'demo-saas.mp4', { type: 'video/mp4' });
    fireEvent.change(fileInput, { target: { files: [localFile] } });
    expect(screen.getByText('demo-saas.mp4')).toBeTruthy();

    // 3. Reset to Guided Canvas
    fireEvent.click(screen.getByRole('button', { name: /Reset to Guided Canvas/i }));
    expect(screen.getByText('Guided SaaS 3-Zoom Canvas')).toBeTruthy();

    // 4. 1-Click Export MP4 succeeds via deterministic pure-JS fallback
    fireEvent.click(screen.getByRole('button', { name: /Export 1080×1920 GPU MP4/i }));
    await waitFor(() => {
      expect(screen.getByText(/Exported MP4/i)).toBeTruthy();
    });
  });

  it('captures live tab clicks and supports Play/Pause/Restart transport controls', async () => {
    const stopSpy = vi.fn();
    vi.spyOn(recorderModule, 'startScreenCaptureWithClickLog').mockResolvedValueOnce({
      stream: {} as MediaStream,
      getClicks: () => [{ timestampMs: 1200, x: 0.42, y: 0.55, targetScale: 1.85, holdMs: 1600 }],
      stop: stopSpy,
    });
    vi.stubGlobal('MediaRecorder', undefined);

    render(<SophiaFlowSceneBuilder locale="en" />);

    fireEvent.click(screen.getByRole('button', { name: /Record Live SaaS Tab/i }));
    await waitFor(() => {
      expect(screen.getByText('Live SaaS Tab Recording')).toBeTruthy();
    });
    expect(stopSpy).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('1 focal zooms (1.85x)').length).toBeGreaterThanOrEqual(1);

    const playBtn = screen.getByRole('button', { name: /Play preview/i });
    fireEvent.click(playBtn);
    expect(screen.getByRole('button', { name: /Pause preview/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Restart 0.0s/i }));
    expect(screen.getByRole('button', { name: /Play preview/i })).toBeTruthy();
  });

  it('stops resolved screen capture session if component unmounts during permission prompt', async () => {
    const stopSpy = vi.fn();
    let resolveCapture!: (value: recorderModule.ScreenCaptureSession) => void;
    vi.spyOn(recorderModule, 'startScreenCaptureWithClickLog').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCapture = resolve;
        }),
    );

    const { unmount } = render(<SophiaFlowSceneBuilder locale="en" />);
    fireEvent.click(screen.getByRole('button', { name: /Record Live SaaS Tab/i }));
    unmount();

    resolveCapture({
      stream: {} as MediaStream,
      getClicks: () => [],
      stop: stopSpy,
    });
    await waitFor(() => {
      expect(stopSpy).toHaveBeenCalledTimes(1);
    });
  });

  it('handles MediaRecorder recording stop, error, beat chip click, and re-download button', async () => {
    let recorderStarted = false;

    class FakeMediaRecorder {
      state = 'inactive';
      ondataavailable: ((ev: { data: Blob }) => void) | null = null;
      onerror: (() => void) | null = null;
      onstop: (() => void) | null = null;
      start = vi.fn(() => {
        this.state = 'recording';
        recorderStarted = true;
        this.ondataavailable?.({ data: new Blob(['webm'], { type: 'video/webm' }) });
      });
      stop = vi.fn(() => {
        this.state = 'inactive';
        this.onstop?.();
      });
    }

    vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
    vi.spyOn(recorderModule, 'startScreenCaptureWithClickLog').mockResolvedValueOnce({
      stream: { getVideoTracks: () => [{ addEventListener: vi.fn() }] } as unknown as MediaStream,
      getClicks: () => [],
      stop: vi.fn(),
    });

    render(<SophiaFlowSceneBuilder locale="vi" />);

    // Start then stop MediaRecorder recording
    fireEvent.click(screen.getByRole('button', { name: /Quay màn hình Tab SaaS 10s/i }));
    await waitFor(() => {
      expect(recorderStarted).toBe(true);
    });
    fireEvent.click(screen.getByRole('button', { name: /Đang quay Tab SaaS/i }));
    await waitFor(() => {
      expect(screen.getByText(/Đã lưu clip/i)).toBeTruthy();
    });

    // Click Beat 4 chip on timeline
    fireEvent.click(screen.getByRole('button', { name: /B4/i }));
    expect(screen.getByText('Nhịp 4/5')).toBeTruthy();

    // Export MP4 and click Download Again
    fireEvent.click(screen.getByRole('button', { name: /Xuất MP4 GPU 1080×1920/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Tải lại \.mp4/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Tải lại \.mp4/i }));
  });

  it('syncs updated initialProject when projectSyncNonce increments', () => {
    const starter = createStarterAffiliateFlowProject('en');
    const { rerender } = render(
      <SophiaFlowSceneBuilder locale="en" initialProject={starter} projectSyncNonce={0} />,
    );

    const hookInput = screen.getByLabelText('Persistent Top Hook Badge') as HTMLInputElement;
    expect(hookInput.value).toBe(starter.topHookBadge);

    const handedOff = {
      ...starter,
      id: 'niche-plan-99',
      topHookBadge: 'HANDED OFF CAMPAIGN HOOK',
      couponCode: 'DEAL99',
    };
    rerender(
      <SophiaFlowSceneBuilder locale="en" initialProject={handedOff} projectSyncNonce={1} />,
    );

    expect(hookInput.value).toBe('HANDED OFF CAMPAIGN HOOK');
    const couponInput = screen.getByLabelText('Sliding Coupon Toast (final 3s)') as HTMLInputElement;
    expect(couponInput.value).toBe('DEAL99');
  });
});
