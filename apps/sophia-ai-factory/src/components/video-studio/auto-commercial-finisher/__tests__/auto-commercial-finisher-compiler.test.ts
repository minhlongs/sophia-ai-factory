import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildExactTimedCaptionWords,
  buildSafeTimedCaptionWords,
  compileCommercialMasterFlowIR,
  detectWebCodecsSupport,
  exportFlowProjectToWebCodecsMp4,
  sanitizeCommercialCopy,
  type AutoCommercialFinisherInput,
} from '../index';

const BASE_INPUT: AutoCommercialFinisherInput = {
  runId: 'run-commercial-001',
  cloudVideoUrl: 'https://cdn.sophia.test/cloud-master.mp4',
  arollVideoUrl: 'https://cdn.sophia.test/kol-aroll.mp4',
  demoVideoUrl: 'https://cdn.sophia.test/saas-demo.mp4',
  kolPortraitUrl: 'https://cdn.sophia.test/kol-portrait.jpg',
  productName: 'Linear Pro https://raw.example.com/ref',
  productDomain: 'linear.app',
  vanityCoupon: 'SOPHIA30',
  pricingSignal: 'Save 3x Time • Commission possible.',
  scriptText:
    'Try Linear Pro today at https://aff.example.com/go and /api/track/click-123 to save 3x hours. Commission possible.',
  durationSec: 21.5,
  preferredLayout: 'pip_bottom_right',
  locale: 'en',
};

function stubWebCodecsGlobals(mockCtx: Record<string, unknown>) {
  class MockOffscreenCanvas {
    constructor(public width: number, public height: number) {}
    getContext() { return mockCtx; }
  }
  class MockVideoFrame { close = vi.fn(); }
  class MockAudioData { close = vi.fn(); }
  class MockVideoEncoder {
    state = 'configured';
    encodeQueueSize = 0;
    constructor(private readonly cb: { output: (c: unknown, m?: unknown) => void }) {}
    static isConfigSupported = vi.fn().mockResolvedValue({ supported: true });
    configure = vi.fn();
    encode = vi.fn(() => {
      this.cb.output({ byteLength: 8, type: 'key', copyTo: (d: Uint8Array) => d.set([0, 0, 0, 4, 0x65, 1, 2, 3]) });
    });
    flush = vi.fn().mockResolvedValue(undefined);
    close = vi.fn(() => { this.state = 'closed'; });
  }
  class MockAudioEncoder {
    state = 'configured';
    constructor(private readonly cb: { output: (c: unknown) => void }) {}
    static isConfigSupported = vi.fn().mockResolvedValue({ supported: true });
    configure = vi.fn();
    encode = vi.fn(() => {
      this.cb.output({ byteLength: 4, copyTo: (d: Uint8Array) => d.set([0xde, 0x04, 0x00, 0x26]) });
    });
    flush = vi.fn().mockResolvedValue(undefined);
    close = vi.fn(() => { this.state = 'closed'; });
  }
  vi.stubGlobal('OffscreenCanvas', MockOffscreenCanvas);
  vi.stubGlobal('VideoFrame', MockVideoFrame);
  vi.stubGlobal('AudioData', MockAudioData);
  vi.stubGlobal('VideoEncoder', MockVideoEncoder);
  vi.stubGlobal('AudioEncoder', MockAudioEncoder);
}

describe('AutoCommercialFinisher Compiler & WebCodecs Runner', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('strips raw URLs, /api/track/ paths, and "Commission possible." from commercial copy', () => {
    const cleaned = sanitizeCommercialCopy(
      'Check https://evil.test/ref and /api/track/abc123 now. Commission possible. Save 40%!',
    );
    expect(cleaned).toBe('Check and now. Save 40%!');
    expect(cleaned).not.toContain('http');
    expect(cleaned).not.toContain('/api/track');
    expect(cleaned.toLowerCase()).not.toContain('commission possible');
  });

  it('compiles 4-layer 5-beat Commercial Master IR with 3x 1.85x zoom keyframes & non-colliding karaoke', () => {
    const ir = compileCommercialMasterFlowIR(BASE_INPUT);
    expect(ir.width).toBe(1080);
    expect(ir.height).toBe(1920);
    expect(ir.kolTrack.map((k) => k.mode)).toEqual(['fullscreen', 'pip_bottom_right', 'fullscreen']);

    const demoSeg = ir.canvasTrack.find((s) => s.kind === 'guided_micro_demo');
    expect(demoSeg?.focalKeyframes).toHaveLength(3);
    for (const kf of demoSeg?.focalKeyframes ?? []) {
      expect(kf.zoom).toBe(1.85);
      expect(['ui_click', 'soft_whoosh']).toContain(kf.sfx);
    }

    const ctaOverlay = ir.overlays.find((o) => o.kind === 'cta_coupon_toast');
    expect(ctaOverlay?.headline).toBe('Code: SOPHIA30 • Link in Pinned Comment');
    expect(ir.captionWords.at(-1)!.endMs).toBeLessThanOrEqual(ctaOverlay!.startMs);
    const joined = ir.captionWords.map((w) => w.word).join(' ');
    expect(joined).not.toContain('/api/track');
    expect(joined.toLowerCase()).not.toContain('commission possible');
  });

  it('supports Vietnamese locale, split_bottom_40 layout, and interactive_steps fallback', () => {
    const ir = compileCommercialMasterFlowIR({
      runId: 'run-vi-002',
      cloudVideoUrl: 'https://cdn.sophia.test/single-track.mp4',
      productName: 'Notion AI',
      vanityCoupon: 'GIAM30',
      preferredLayout: 'split_bottom_40',
      locale: 'vi',
    });
    expect(ir.kolTrack[1]?.mode).toBe('split_bottom_40');
    expect(ir.ingredients.productDemoSource.kind).toBe('interactive_steps');
    expect(ir.overlays.find((o) => o.kind === 'cta_coupon_toast')?.headline).toBe(
      'Mã: GIAM30 • Link ở Bình luận ghim',
    );
    expect(buildSafeTimedCaptionWords('', 10_000)).toEqual([]);
  });

  it('assigns videoWidth/videoHeight on loaded KOL video, exports H.264+AAC MP4, and fails cleanly on CORS error', async () => {
    const drawImage = vi.fn();
    const mockCtx = {
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left',
      textBaseline: 'alphabetic', globalAlpha: 1, shadowColor: '', shadowBlur: 0, shadowOffsetY: 0,
      save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(), beginPath: vi.fn(),
      closePath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), arc: vi.fn(), quadraticCurveTo: vi.fn(),
      rect: vi.fn(), clip: vi.fn(), fill: vi.fn(), stroke: vi.fn(), fillRect: vi.fn(),
      measureText: vi.fn((t: string) => ({ width: t.length * 20 })), fillText: vi.fn(), drawImage,
    };
    stubWebCodecsGlobals(mockCtx);
    expect(detectWebCodecsSupport()).toBe(true);

    const origCreateElement = document.createElement.bind(document);
    let shouldFailVideo = false;
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = origCreateElement(tag);
      if (tag === 'video') {
        Object.defineProperty(el, 'videoWidth', { value: 1080, configurable: true });
        Object.defineProperty(el, 'videoHeight', { value: 1920, configurable: true });
        (el as HTMLVideoElement).pause = vi.fn();
        (el as HTMLVideoElement).load = vi.fn();
        queueMicrotask(() => el.dispatchEvent(new Event(shouldFailVideo ? 'error' : 'loadeddata')));
      }
      return el;
    });

    const ir = compileCommercialMasterFlowIR({
      ...BASE_INPUT, arollVideoUrl: undefined, demoVideoUrl: undefined, durationSec: 18,
    });
    const progress: number[] = [];
    const result = await exportFlowProjectToWebCodecsMp4(ir, { onProgress: (p) => progress.push(p) });

    expect(result.blob.type).toBe('video/mp4');
    expect(result.byteSize).toBeGreaterThan(200);
    expect(result.sfxEventsMixed).toBe(3);
    expect(drawImage).toHaveBeenCalled();
    expect(progress.at(-1)).toBe(100);

    shouldFailVideo = true;
    await expect(exportFlowProjectToWebCodecsMp4(ir)).rejects.toThrow('CORS/media load');
  });

  it('maps exact ElevenLabs wordTimings with 0ms drift, strips [excited] tags & URLs, and prevents CTA overlap', () => {
    const ir = compileCommercialMasterFlowIR({
      ...BASE_INPUT,
      durationSec: 20, // ctaStartMs = 16_600
      wordTimings: [
        { word: '[excited]', startSec: 0.0, endSec: 0.12 },
        { word: 'Watch', startSec: 0.125, endSec: 0.487 },
        { word: 'Linear', startSec: 0.512, endSec: 0.964 },
        { word: 'https://evil.test/ref', startSec: 1.0, endSec: 1.3 },
        { word: '[whispers]', startSec: 1.35, endSec: 1.5 },
        { word: '3x', startSec: 1.52, endSec: 1.89 },
        { word: 'faster', startSec: 16.4, endSec: 17.2 }, // straddles ctaStartMs=16600 -> clamped
        { word: 'hidden', startSec: 17.5, endSec: 18.0 }, // inside CTA toast -> dropped
      ],
    });

    const ctaOverlay = ir.overlays.find((o) => o.kind === 'cta_coupon_toast');
    expect(ctaOverlay?.startMs).toBe(16_600);
    expect(ir.captionWords).toEqual([
      { word: 'Watch', startMs: 125, endMs: 487, emphasis: false },
      { word: 'Linear', startMs: 512, endMs: 964, emphasis: false },
      { word: '3x', startMs: 1520, endMs: 1890, emphasis: true },
      { word: 'faster', startMs: 16400, endMs: 16600, emphasis: false },
    ]);
    expect(sanitizeCommercialCopy('[excited] Save 40% [pause 0.3s]')).toBe('Save 40%');
    expect(buildExactTimedCaptionWords([], 10_000)).toEqual([]);
  });

  it('compiles realUiScreenshots into interactive_steps + multi-step zooms and routes ctaArollVideoUrl to Beat 5', async () => {
    const screenshots = [
      'https://cdn.sophia.test/ui-dashboard.png',
      'https://cdn.sophia.test/ui-automation.png',
      'https://cdn.sophia.test/ui-results.png',
    ];
    const ir = compileCommercialMasterFlowIR({
      ...BASE_INPUT,
      demoVideoUrl: undefined,
      realUiScreenshots: [...screenshots, 'javascript:alert(1)'],
      ctaArollVideoUrl: 'https://cdn.sophia.test/kol-cta-return.mp4',
      durationSec: 18,
    });

    expect(ir.ingredients.productDemoSource.kind).toBe('interactive_steps');
    if (ir.ingredients.productDemoSource.kind === 'interactive_steps') {
      expect(ir.ingredients.productDemoSource.screenshots).toEqual(screenshots);
    }

    const demoSegs = ir.canvasTrack.filter((s) => s.kind === 'guided_micro_demo');
    expect(demoSegs).toHaveLength(3);
    expect(demoSegs.map((s) => s.stepIndex)).toEqual([0, 1, 2]);
    expect(demoSegs.map((s) => s.mediaUrl)).toEqual(screenshots);

    expect(ir.kolTrack[2]?.videoUrl).toBe('https://cdn.sophia.test/kol-cta-return.mp4');
    expect(ir.canvasTrack.at(-1)?.mediaUrl).toBe('https://cdn.sophia.test/kol-cta-return.mp4');

    // Verify WebCodecs runner loads stepScreenshots + ctaArollVideoUrl and draws frames
    const drawImage = vi.fn();
    const mockCtx = {
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left',
      textBaseline: 'alphabetic', globalAlpha: 1, shadowColor: '', shadowBlur: 0, shadowOffsetY: 0,
      save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(), beginPath: vi.fn(),
      closePath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), arc: vi.fn(), quadraticCurveTo: vi.fn(),
      rect: vi.fn(), clip: vi.fn(), fill: vi.fn(), stroke: vi.fn(), fillRect: vi.fn(),
      measureText: vi.fn((t: string) => ({ width: t.length * 20 })), fillText: vi.fn(), drawImage,
    };
    stubWebCodecsGlobals(mockCtx);
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = origCreateElement(tag);
      if (tag === 'video') {
        Object.defineProperty(el, 'videoWidth', { value: 1080, configurable: true });
        Object.defineProperty(el, 'videoHeight', { value: 1920, configurable: true });
        (el as HTMLVideoElement).pause = vi.fn();
        (el as HTMLVideoElement).load = vi.fn();
        queueMicrotask(() => el.dispatchEvent(new Event('loadeddata')));
      }
      if (tag === 'img') {
        Object.defineProperty(el, 'naturalWidth', { value: 1080, configurable: true });
        Object.defineProperty(el, 'naturalHeight', { value: 1920, configurable: true });
        queueMicrotask(() => el.dispatchEvent(new Event('load')));
      }
      return el;
    });

    const exported = await exportFlowProjectToWebCodecsMp4(ir);
    expect(exported.blob.type).toBe('video/mp4');
    expect(exported.sfxEventsMixed).toBe(3);
    expect(drawImage).toHaveBeenCalled();
  });
});
