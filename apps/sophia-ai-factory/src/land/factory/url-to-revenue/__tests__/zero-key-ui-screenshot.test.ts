/**
 * @vitest-environment node
 */
import { describe, it, expect, vi } from 'vitest';
import {
  extractFeatureImageUrls,
  pickHighestResSrcsetUrl,
} from '../saas-proof-card-media-harvester';
import { fetchZeroKeyLiveSaasScreenshotUrl } from '../zero-key-ui-screenshot';
import {
  extractSaasProofCard,
  extractSaasProofCardFromHtml,
} from '../saas-proof-card-extractor';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('srcset / <picture> / twitter:image UI harvester', () => {
  it('picks the largest width descriptor from <picture><source srcset> and <img srcset>', () => {
    const base = new URL('https://cursor.com');
    const html = `
      <picture>
        <source type="image/webp" srcset="/_next/image?url=%2Fhero.png&amp;w=640 640w, /_next/image?url=%2Fhero.png&amp;w=1600 1600w, /_next/image?url=%2Fhero.png&amp;w=1200 1200w" />
        <img src="/_next/image?url=%2Fhero.png&amp;w=640" alt="Cursor IDE" />
      </picture>
      <img data-src="https://cdn.cursor.com/ui/composer-panel.png" alt="Composer Panel" />
      <img srcset="/ui/tab-1x.png 1x,/ui/tab-2x.png 2x" alt="Tab Autocomplete" />
    `;

    expect(extractFeatureImageUrls(html, base)).toEqual([
      'https://cursor.com/_next/image?url=%2Fhero.png&w=1600',
      'https://cdn.cursor.com/ui/composer-panel.png',
      'https://cursor.com/ui/tab-2x.png',
    ]);
  });

  it('preserves Cloudinary comma params inside srcset and falls back to <meta name="twitter:image">', () => {
    const base = new URL('https://linear.app');
    const best = pickHighestResSrcsetUrl(
      'https://res.cloudinary.com/linear/image/upload/w_640,q_auto/board.png 640w, https://res.cloudinary.com/linear/image/upload/w_1600,q_auto/board.png 1600w',
      base,
    );
    expect(best?.toString()).toBe(
      'https://res.cloudinary.com/linear/image/upload/w_1600,q_auto/board.png',
    );

    const spaHtml = `
      <html>
        <head>
          <title>Linear</title>
          <meta name="twitter:image" content="/social/linear-workspace-preview.png" />
        </head>
        <body>
          <video><source type="video/mp4" srcset="/demo.mp4 1200w" /></video>
          <div id="__next"></div>
        </body>
      </html>
    `;
    expect(extractFeatureImageUrls(spaHtml, base)).toEqual([
      'https://linear.app/social/linear-workspace-preview.png',
    ]);
  });
});

describe('fetchZeroKeyLiveSaasScreenshotUrl (Microlink SSRF-locked)', () => {
  it('blocks private/loopback/non-HTTPS productUrl without calling fetch', async () => {
    const fetchSpy = vi.fn();
    const blocked = [
      'http://127.0.0.1/admin',
      'https://169.254.169.254/latest/meta-data/',
      'http://elevenlabs.io',
      'https://localhost:3000/internal',
    ];

    for (const productUrl of blocked) {
      const result = await fetchZeroKeyLiveSaasScreenshotUrl({
        productUrl,
        fetchImpl: fetchSpy as never,
      });
      expect(result).toBeNull();
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('calls Microlink with 9:16 mobile viewport by default and validates returned screenshot URL', async () => {
    const fetchSpy = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      jsonResponse({
        status: 'success',
        data: {
          screenshot: {
            url: 'https://iad.microlink.io/shots/elevenlabs-mobile.png',
          },
        },
      }),
    );

    const url = await fetchZeroKeyLiveSaasScreenshotUrl({
      productUrl: 'https://elevenlabs.io',
      fetchImpl: fetchSpy as never,
    });

    expect(url).toBe('https://iad.microlink.io/shots/elevenlabs-mobile.png');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const calledUrl = new URL(String(fetchSpy.mock.calls[0]?.[0]));
    expect(calledUrl.origin).toBe('https://api.microlink.io');
    expect(calledUrl.searchParams.get('url')).toBe('https://elevenlabs.io/');
    expect(calledUrl.searchParams.get('screenshot')).toBe('true');
    expect(calledUrl.searchParams.get('meta')).toBe('false');
    expect(calledUrl.searchParams.get('viewport.width')).toBe('430');
    expect(calledUrl.searchParams.get('viewport.height')).toBe('932');
    expect(calledUrl.searchParams.get('viewport.deviceScaleFactor')).toBe('2');
    expect(calledUrl.searchParams.get('viewport.isMobile')).toBe('true');
  });

  it('supports desktop_16x9 viewport and rejects unsafe returned screenshot URLs (SSRF)', async () => {
    const desktopFetch = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      jsonResponse({
        status: 'success',
        data: { screenshot: { url: 'https://iad.microlink.io/shots/cursor-desktop.png' } },
      }),
    );
    const desktopUrl = await fetchZeroKeyLiveSaasScreenshotUrl({
      productUrl: 'https://cursor.com',
      viewport: 'desktop_16x9',
      fetchImpl: desktopFetch as never,
    });
    expect(desktopUrl).toBe('https://iad.microlink.io/shots/cursor-desktop.png');
    const called = new URL(String(desktopFetch.mock.calls[0]?.[0]));
    expect(called.searchParams.get('viewport.width')).toBe('1280');
    expect(called.searchParams.get('viewport.isMobile')).toBe('false');

    const ssrfOutputFetch = vi.fn(async () =>
      jsonResponse({
        status: 'success',
        data: { screenshot: { url: 'http://127.0.0.1/internal.png' } },
      }),
    );
    expect(
      await fetchZeroKeyLiveSaasScreenshotUrl({
        productUrl: 'https://cursor.com',
        fetchImpl: ssrfOutputFetch as never,
      }),
    ).toBeNull();
  });

  it('returns null gracefully on 429 rate-limit, timeout abort, or malformed payload', async () => {
    const rateLimited = vi.fn(async () => jsonResponse({ status: 'fail' }, 429));
    expect(
      await fetchZeroKeyLiveSaasScreenshotUrl({
        productUrl: 'https://linear.app',
        fetchImpl: rateLimited as never,
      }),
    ).toBeNull();

    const timedOut = vi.fn(async () => {
      throw new DOMException('The operation timed out.', 'TimeoutError');
    });
    expect(
      await fetchZeroKeyLiveSaasScreenshotUrl({
        productUrl: 'https://linear.app',
        timeoutMs: 50,
        fetchImpl: timedOut as never,
      }),
    ).toBeNull();

    const malformed = vi.fn(async () => jsonResponse({ status: 'success', data: {} }, 200));
    expect(
      await fetchZeroKeyLiveSaasScreenshotUrl({
        productUrl: 'https://linear.app',
        fetchImpl: malformed as never,
      }),
    ).toBeNull();
  });
});

describe('extractSaasProofCard zero-key live screenshot enrichment', () => {
  it('enriches JS-hydrated SPA pages with liveScreenshotUrl when featureImageUrls is empty', async () => {
    const htmlFetch = vi.fn(async () =>
      new Response('<html><head><title>Cursor AI</title></head><body><div id="__next"></div></body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      }),
    );
    const screenshotFetch = vi.fn(async () =>
      jsonResponse({
        status: 'success',
        data: { screenshot: { url: 'https://iad.microlink.io/shots/cursor-live.png' } },
      }),
    );

    const card = await extractSaasProofCard('https://cursor.com', {
      fetchImpl: htmlFetch as never,
      screenshotFetchImpl: screenshotFetch as never,
    });

    expect(card.liveScreenshotUrl).toBe('https://iad.microlink.io/shots/cursor-live.png');
    expect(card.featureImageUrls).toEqual(['https://iad.microlink.io/shots/cursor-live.png']);
    expect(screenshotFetch).toHaveBeenCalledTimes(1);
  });

  it('skips Microlink when HTML already has feature images and never fails when Microlink errors', async () => {
    const htmlWithImg = vi.fn(async () =>
      new Response(
        '<html><head><title>Linear</title></head><body><img src="/ui/board.png" width="1280" height="720" alt="Board" /></body></html>',
        { status: 200, headers: { 'Content-Type': 'text/html' } },
      ),
    );
    const screenshotFetch = vi.fn();

    const cardWithImg = await extractSaasProofCard('https://linear.app', {
      fetchImpl: htmlWithImg as never,
      screenshotFetchImpl: screenshotFetch as never,
    });
    expect(cardWithImg.featureImageUrls).toEqual(['https://linear.app/ui/board.png']);
    expect(cardWithImg.liveScreenshotUrl).toBeUndefined();
    expect(screenshotFetch).not.toHaveBeenCalled();

    const syncCard = extractSaasProofCardFromHtml(
      'https://cursor.com',
      '<html><head><title>Cursor</title></head><body></body></html>',
    );
    expect(syncCard.liveScreenshotUrl).toBeUndefined();
  });
});
