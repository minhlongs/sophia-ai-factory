/**
 * Tests: URL Product Extractor SSRF & Safe Redirect Handling
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { extractProductInfo } from '../url-product-extractor';

function makeHtmlResponse(html: string, status = 200): Response {
  const bytes = new TextEncoder().encode(html);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  return new Response(stream, {
    status,
    headers: { 'content-type': 'text/html' },
  });
}

function makeRedirectResponse(location: string, status = 302): Response {
  return new Response(null, {
    status,
    headers: { location },
  });
}

describe('extractProductInfo — SSRF & Redirect Guard', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('extracts metadata from a valid public HTTPS URL using redirect: manual', async () => {
    fetchMock.mockResolvedValueOnce(
      makeHtmlResponse(
        '<html><head><meta property="og:title" content="Widget Pro" /><meta property="og:description" content="Best widget" /><meta property="og:image" content="https://cdn.example.com/w.jpg" /><meta property="product:price:amount" content="49.99" /></head></html>',
      ),
    );

    const info = await extractProductInfo('https://shop.example.com/widget');
    expect(info).toEqual({
      title: 'Widget Pro',
      description: 'Best widget',
      imageUrl: 'https://cdn.example.com/w.jpg',
      price: '49.99',
      canonical: 'https://shop.example.com/widget',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(init?.redirect).toBe('manual');
  });

  it.each([
    'http://shop.example.com/widget',
    'https://127.0.0.1/admin',
    'https://169.254.169.254/latest/meta-data/',
    'https://localhost/secret',
    'https://10.0.0.1/internal',
    'https://user:pass@shop.example.com/widget',
  ])('blocks unsafe initial URL %s without calling fetch', async (unsafeUrl) => {
    await expect(extractProductInfo(unsafeUrl)).rejects.toThrow('SSRF_BLOCKED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('follows safe public HTTPS redirects up to max hops', async () => {
    fetchMock
      .mockResolvedValueOnce(makeRedirectResponse('https://cdn.example.com/final-product', 302))
      .mockResolvedValueOnce(
        makeHtmlResponse('<html><head><title>Redirected Item</title></head></html>'),
      );

    const info = await extractProductInfo('https://short.example.com/p/1');
    expect(info.title).toBe('Redirected Item');
    expect(info.canonical).toBe('https://cdn.example.com/final-product');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe('https://cdn.example.com/final-product');
  });

  it.each([
    'http://shop.example.com/downgrade',
    'https://127.0.0.1/internal',
    'https://169.254.169.254/latest/meta-data/iam/security-credentials/',
    'https://localhost:8080/admin',
  ])('blocks 302 redirect to unsafe target %s without fetching it', async (unsafeTarget) => {
    fetchMock.mockResolvedValueOnce(makeRedirectResponse(unsafeTarget, 302));

    await expect(extractProductInfo('https://short.example.com/evil')).rejects.toThrow(
      'SSRF_BLOCKED',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails when redirect chain exceeds maximum allowed hops', async () => {
    fetchMock
      .mockResolvedValueOnce(makeRedirectResponse('https://a.example.com/1', 302))
      .mockResolvedValueOnce(makeRedirectResponse('https://a.example.com/2', 302))
      .mockResolvedValueOnce(makeRedirectResponse('https://a.example.com/3', 302))
      .mockResolvedValueOnce(makeRedirectResponse('https://a.example.com/4', 302));

    await expect(extractProductInfo('https://a.example.com/0')).rejects.toThrow(
      'Too many redirects',
    );
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
