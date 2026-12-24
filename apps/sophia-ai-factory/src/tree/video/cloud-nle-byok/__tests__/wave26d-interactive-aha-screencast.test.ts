import { describe, it, expect, vi } from 'vitest';
import {
  MIN_COLD_BOOT_TRIM_MS,
  compileInteractiveAhaScreencastPlan,
  validateSafeDeclarativeSelector,
} from '../interactive-aha-screencast-planner';
import {
  SCREENSHOTONE_ANIMATE_ENDPOINT,
  URLBOX_RENDER_ENDPOINT,
  captureInteractiveSaasAhaMp4,
} from '../live-saas-scroll-capture-client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('wave26d-interactive-aha-screencast', () => {
  it('validates safe declarative CSS selectors and rejects XSS/DOM/password selectors fail-closed', () => {
    for (const safe of [
      '#generate-demo-btn',
      '.pricing-toggle[data-plan=pro]',
      'main > section.hero button.cta-primary',
      '[data-testid=aha-tab-analytics]',
    ]) {
      const res = validateSafeDeclarativeSelector(safe);
      expect(res.ok).toBe(true);
    }

    for (const unsafe of [
      '',
      '   ',
      '<script>alert(1)</script>',
      'javascript:alert(1)',
      'button[onclick=eval(x)]',
      '#cookie-consent-read',
      'div[data-x=localStorage]',
      'document.body',
      'button[data-name="quoted"]',
      "button[data-name='single']",
      'button; drop table users',
      'input[type=password]',
      'form input[name=password]',
    ]) {
      const res = validateSafeDeclarativeSelector(unsafe);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.code).toBe('UNSAFE_SELECTOR');
    }
  });

  it('compiles 1080p/30fps mobile & desktop plans with >=1000ms cold-boot trim and 60fps HyperFrames keyframes', () => {
    const mobilePlan = compileInteractiveAhaScreencastPlan({
      productUrl: 'https://linear.app/features',
      preset: 'mobile_split_top_1080p',
      trimInitialColdBootMs: 250,
      steps: [
        {
          action: 'click_selector',
          selector: '#try-live-demo',
          label: 'Open interactive workspace',
          waitBeforeMs: 500,
          holdMs: 1500,
          spotlightX: 0.42,
          spotlightY: 0.31,
        },
        {
          action: 'tab_switch',
          selector: '[data-tab=roadmap]',
          label: 'Switch to roadmap view',
          waitBeforeMs: 500,
          holdMs: 1500,
          spotlightX: 0.65,
          spotlightY: 0.2,
          zoomScale: 1.5,
        },
        {
          action: 'smooth_scroll_to',
          selector: '#metrics-section',
          label: 'Scroll to live velocity chart',
          waitBeforeMs: 250,
          holdMs: 1250,
        },
      ],
    });

    expect(mobilePlan.ok).toBe(true);
    if (!mobilePlan.ok) return;

    expect(mobilePlan.value.resolution).toEqual({ width: 1080, height: 1920 });
    expect(mobilePlan.value.fps).toBe(30);
    expect(mobilePlan.value.trimInitialColdBootMs).toBe(MIN_COLD_BOOT_TRIM_MS);
    expect(mobilePlan.value.screenshotOnePayload).toMatchObject({
      viewport_width: 540,
      viewport_height: 960,
      device_scale_factor: 2,
      delay: 1,
      block_cookie_banners: true,
      block_ads: true,
      block_chats: true,
      click: '#try-live-demo',
      scroll_into_view: '#metrics-section',
    });
    expect(mobilePlan.value.urlboxPayload).toMatchObject({
      width: 540,
      height: 960,
      retina: true,
      delay: 1000,
      hide_cookie_banners: true,
      block_ads: true,
      video_scroll: true,
    });

    const kf = mobilePlan.value.hyperFramesKeyframes;
    expect(kf).toHaveLength(3);
    expect(kf[0]).toMatchObject({
      stepIndex: 0,
      startMs: 500,
      endMs: 2000,
      startFrame60fps: 30,
      endFrame60fps: 120,
      spotlightX: 0.42,
      spotlightY: 0.31,
      zoomScale: 1.35,
      springEasing: 'spring(1, 180, 22)',
    });
    expect(kf[1]).toMatchObject({
      stepIndex: 1,
      startMs: 2500,
      endMs: 4000,
      startFrame60fps: 150,
      endFrame60fps: 240,
      zoomScale: 1.5,
    });

    const desktopPlan = compileInteractiveAhaScreencastPlan({
      productUrl: 'https://cursor.com',
      preset: 'desktop_dashboard_1080p',
      darkMode: true,
      steps: [{ action: 'hover_highlight', selector: '.editor-cta', label: 'Highlight AI tab' }],
    });
    expect(desktopPlan.ok).toBe(true);
    if (desktopPlan.ok) {
      expect(desktopPlan.value.resolution).toEqual({ width: 1920, height: 1080 });
      expect(desktopPlan.value.screenshotOnePayload.viewport_width).toBe(960);
      expect(desktopPlan.value.screenshotOnePayload.viewport_height).toBe(540);
      expect(desktopPlan.value.screenshotOnePayload.dark_mode).toBe(true);
    }
  });

  it('captures interactive Aha MP4 via ScreenshotOne & Urlbox and fails closed on SSRF or unsafe selectors', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ data: { url: 'https://cdn.screenshotone.com/aha.mp4' } }))
      .mockResolvedValueOnce(jsonResponse({ renderUrl: 'https://cdn.urlbox.io/aha-desktop.mp4' }));

    const s1 = await captureInteractiveSaasAhaMp4({
      provider: 'screenshotone',
      apiKey: 's1_wave26d_key',
      userId: 'w26d-u1',
      productUrl: 'https://linear.app',
      steps: [
        { action: 'click_selector', selector: '#demo-btn', label: 'Click live demo' },
        { action: 'pause_focus', label: 'Hold result' },
      ],
      fetchImpl,
    });
    expect(s1.ok).toBe(true);
    if (s1.ok) {
      expect(s1.value.videoUrl).toBe('https://cdn.screenshotone.com/aha.mp4');
      expect(s1.value.trimInitialColdBootMs).toBe(1000);
      expect(s1.value.fps).toBe(30);
      expect(s1.value.hyperFramesKeyframes).toHaveLength(2);
    }
    expect(fetchImpl.mock.calls[0]?.[0]).toBe(SCREENSHOTONE_ANIMATE_ENDPOINT);

    const ub = await captureInteractiveSaasAhaMp4({
      provider: 'urlbox',
      apiKey: 'ub_wave26d_key',
      userId: 'w26d-u2',
      productUrl: 'https://cursor.com',
      preset: 'desktop_dashboard_1080p',
      steps: [{ action: 'tab_switch', selector: '.tab-agents', label: 'Switch agent tab' }],
      fetchImpl,
    });
    expect(ub.ok).toBe(true);
    if (ub.ok) {
      expect(ub.value.resolution).toEqual({ width: 1920, height: 1080 });
    }
    expect(fetchImpl.mock.calls[1]?.[0]).toBe(URLBOX_RENDER_ENDPOINT);

    const blockedFetch = vi.fn<typeof fetch>();
    const badSelector = await captureInteractiveSaasAhaMp4({
      provider: 'screenshotone',
      apiKey: 's1_blocked_key',
      productUrl: 'https://linear.app',
      steps: [{ action: 'click_selector', selector: 'input[type=password]', label: 'Nope' }],
      fetchImpl: blockedFetch,
    });
    expect(badSelector.ok).toBe(false);
    if (!badSelector.ok) expect(badSelector.error.code).toBe('UNSAFE_SELECTOR');

    const badSsrf = await captureInteractiveSaasAhaMp4({
      provider: 'urlbox',
      apiKey: 'ub_blocked_key',
      productUrl: 'https://169.254.169.254/latest/meta-data',
      steps: [{ action: 'pause_focus', label: 'Metadata' }],
      fetchImpl: blockedFetch,
    });
    expect(badSsrf.ok).toBe(false);
    if (!badSsrf.ok) expect(badSsrf.error.code).toBe('SSRF_BLOCKED');

    for (const restrictedUrl of [
      'https://linear.app/en/login',
      'https://linear.app/app/checkout',
      'https://linear.app/%6c%6f%67%69%6e',
    ]) {
      const restricted = compileInteractiveAhaScreencastPlan({
        productUrl: restrictedUrl,
        steps: [{ action: 'pause_focus', label: 'Blocked auth path' }],
      });
      expect(restricted.ok).toBe(false);
      if (!restricted.ok) expect(restricted.error.code).toBe('RESTRICTED_AUTH_OR_PAYWALL_PATH');
    }

    const overCap = compileInteractiveAhaScreencastPlan({
      productUrl: 'https://linear.app/features',
      steps: Array.from({ length: 6 }, (_, idx) => ({
        action: 'pause_focus' as const,
        label: `Step ${idx + 1}`,
        waitBeforeMs: 1000,
        holdMs: 4000,
      })),
    });
    expect(overCap.ok).toBe(false);
    if (!overCap.ok) expect(overCap.error.code).toBe('INVALID_AHA_STEPS');

    expect(blockedFetch).not.toHaveBeenCalled();
  });
});
