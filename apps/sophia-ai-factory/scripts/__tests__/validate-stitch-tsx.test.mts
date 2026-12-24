import { describe, expect, it, vi } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  UPSTREAM_PINNED_COMMIT,
  VERIFICATION_SCOPE,
  validateLoopbackCapture,
  validateStitchTsxSource,
  validateOutputPathContainment,
  resolveCaptureOutputPath,
  isLoopbackUrl,
  isAllowedSubresourceUrl,
  createLoopbackCaptureContext,
} from '../validate-stitch-tsx.mjs';

describe('validate-stitch-tsx (Stitch Skills Compatibility C1–C3)', () => {
  it('pins upstream commit and enforces C1 non-authority verification_scope', () => {
    expect(UPSTREAM_PINNED_COMMIT).toBe('73941662988b4a04752ad0fe9f44d6a29a42bd3f');
    expect(VERIFICATION_SCOPE).toBe(
      'AST_STRUCTURAL_EVIDENCE_ONLY_NOT_BEHAVIORAL_OR_VISUAL_PARITY',
    );
  });

  describe('TSX AST validation (positive & negative)', () => {
    it('passes a clean Stitch TSX component using canonical imports and typography', () => {
      const cleanSource = `
        import React from 'react';
        import { Link } from '@/navigation';

        export function CleanStitchCard({ title }: { title: string }) {
          return (
            <section className="font-sans">
              <h2>{title}</h2>
              <Link href="/vi/dashboard">Open</Link>
            </section>
          );
        }
      `;
      const result = validateStitchTsxSource(cleanSource, 'clean-card.tsx');
      expect(result.status).toBe('STITCH_TSX_PASS');
      expect(result.verification_scope).toBe(VERIFICATION_SCOPE);
      expect(result.errors).toEqual([]);
    });

    it('rejects banned imports, explicit any, dangerouslySetInnerHTML, console.log, and legacy fonts', () => {
      const badSource = `
        import { getSession } from '@/lib/auth';
        export function BadStitchCard({ data }: { data: any }) {
          console.log(data, getSession);
          return (
            <div style={{ fontFamily: 'Plus Jakarta Sans' }} dangerouslySetInnerHTML={{ __html: '<b>x</b>' }} />
          );
        }
      `;
      const result = validateStitchTsxSource(badSource, 'bad-card.tsx');
      expect(result.status).toBe('STITCH_TSX_FAIL');
      const codes = result.errors.map((e: { code: string }) => e.code);
      expect(codes).toContain('BANNED_IMPORT');
      expect(codes).toContain('FORBIDDEN_ANY_TYPE');
      expect(codes).toContain('FORBIDDEN_DANGEROUS_HTML');
      expect(codes).toContain('FORBIDDEN_CONSOLE_CALL');
      expect(codes).toContain('BANNED_LEGACY_FONT');
    });

    it('rejects malformed TSX syntax', () => {
      const brokenSource = `export function Broken() { return <div><span></div>; }`;
      const result = validateStitchTsxSource(brokenSource, 'broken.tsx');
      expect(result.status).toBe('STITCH_TSX_FAIL');
      expect(result.errors.some((e: { code: string }) => e.code === 'TSX_SYNTAX_ERROR')).toBe(true);
    });
  });

  describe('Loopback capture & output path containment (C2)', () => {
    it('passes loopback target, loopback redirects, loopback/data subresources, and contained output path', () => {
      const res = validateLoopbackCapture({
        url: 'http://127.0.0.1:3077/vi/login',
        redirects: ['http://localhost:3077/vi/dashboard'],
        subresources: [
          'http://127.0.0.1:3077/_next/static/chunk.js',
          'data:image/png;base64,AAAA',
          'blob:http://127.0.0.1:3077/uuid',
        ],
        outputPath: 'u01/u01-desk-dark.png',
        allowedOutputRoot: '/tmp/sophia-evidence',
      });
      expect(res.status).toBe('LOOPBACK_CAPTURE_PASS');
      expect(res.errors).toEqual([]);
    });

    it('rejects external target URL, external redirect, external subresource, and path traversal', () => {
      const res = validateLoopbackCapture({
        url: 'https://example.com/vi/login',
        redirects: ['https://evil.example.org/steal'],
        subresources: ['https://fonts.googleapis.com/css2?family=Inter'],
        outputPath: '../../etc/passwd',
        allowedOutputRoot: '/tmp/sophia-evidence',
      });
      expect(res.status).toBe('LOOPBACK_CAPTURE_FAIL');
      const codes = res.errors.map((e: { code: string }) => e.code);
      expect(codes).toContain('NON_LOOPBACK_TARGET_URL');
      expect(codes).toContain('NON_LOOPBACK_REDIRECT_URL');
      expect(codes).toContain('NON_LOOPBACK_SUBRESOURCE_URL');
      expect(codes).toContain('OUTPUT_PATH_ESCAPES_ALLOWED_ROOT');
    });
  });
});

describe('Capture boundary regressions', () => {
  it.each(['http://127.0.0.1:3000', 'http://localhost:3000', 'https://[::1]:3000'])('allows loopback %s', (url) => {
    expect(isLoopbackUrl(url)).toBe(true);
  });
  it.each(['https://localhost.evil.invalid', 'file:///tmp/a', 'http://user:pass@localhost', 'http://192.168.0.1', 'http://[::ffff:192.168.0.1]', 'javascript:alert(1)'])('rejects non-loopback or credentials %s', (url) => {
    expect(isLoopbackUrl(url)).toBe(false);
  });
  it('rejects remote and opaque blob origins', () => {
    expect(isAllowedSubresourceUrl('blob:https://example.invalid/id')).toBe(false);
    expect(isAllowedSubresourceUrl('blob:null/id')).toBe(false);
    expect(isAllowedSubresourceUrl('blob:http://localhost:3000/id')).toBe(true);
  });
  it('requires output paths and well-formed request lists', () => {
    expect(validateLoopbackCapture({ url: 'http://localhost:3000' }).status).toBe('LOOPBACK_CAPTURE_FAIL');
    expect(validateLoopbackCapture({ url: 'http://localhost:3000', redirects: null }).status).toBe('LOOPBACK_CAPTURE_FAIL');
  });
  it('rejects traversal, dangling links, and symlink escapes including new child files', () => {
    const root = mkdtempSync(join(tmpdir(), 'stitch-paths-'));
    try {
      const evidence = join(root, 'evidence');
      const outside = join(root, 'outside');
      mkdirSync(evidence); mkdirSync(outside);
      symlinkSync(outside, join(evidence, 'linked'));
      symlinkSync(join(root, 'missing'), join(evidence, 'dangling'));
      expect(validateOutputPathContainment('new/nested/capture.png', evidence).ok).toBe(true);
      expect(validateOutputPathContainment('linked/new/capture.png', evidence).ok).toBe(false);
      expect(validateOutputPathContainment('dangling/capture.png', evidence).ok).toBe(false);
      expect(validateOutputPathContainment('a/../capture.png', evidence).ok).toBe(false);
      expect(validateOutputPathContainment('', evidence).ok).toBe(false);
      expect(validateOutputPathContainment('../outside/capture.png', evidence).ok).toBe(false);
      expect(() => resolveCaptureOutputPath(join(outside, 'capture.png'))).toThrow();
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  async function captureFixture() {
    const handlers = new Map<string, (...args: any[]) => unknown>();
    let handler: (route: any) => Promise<void>;
    let websocketHandler: (socket: any) => void;
    const context = {
      route: vi.fn(async (_pattern, fn) => { handler = fn; }),
      routeWebSocket: vi.fn(async (_pattern, fn) => { websocketHandler = fn; }),
      on: vi.fn((event, fn) => { handlers.set(event, fn); }),
      close: vi.fn(async () => {}),
    };
    const browser = { newContext: vi.fn(async () => context) };
    const capture = await createLoopbackCaptureContext(browser);
    const makeRoute = (url: string, method = 'GET') => ({
      request: () => ({ url: () => url, method: () => method }),
      abort: vi.fn(async () => {}),
      fetch: vi.fn(),
      fulfill: vi.fn(async () => {}),
    });
    return { capture, browser, makeRoute, handle: (r: any) => handler(r), socket: (s: any) => websocketHandler(s) };
  }

  it('intercepts external subresources and mutation requests before network', async () => {
    const f = await captureFixture();
    expect(f.browser.newContext).toHaveBeenCalledWith({ serviceWorkers: 'block', acceptDownloads: false });
    for (const [url, method] of [['https://example.invalid/image.png', 'GET'], ['http://localhost:3000/api/pay', 'POST']]) {
      const route = f.makeRoute(url, method);
      await f.handle(route);
      expect(route.fetch).not.toHaveBeenCalled();
      expect(route.abort).toHaveBeenCalled();
    }
    expect(() => f.capture.assertSafe()).toThrow('LOOPBACK_CAPTURE_FAIL');
  });
  it('blocks an off-host redirect before fetching its target', async () => {
    const f = await captureFixture();
    const route = f.makeRoute('http://localhost:3000/redirect');
    route.fetch.mockResolvedValue({ status: () => 302, headers: () => ({ location: 'https://example.invalid/target' }), dispose: vi.fn() });
    await f.handle(route);
    expect(route.fetch).toHaveBeenCalledTimes(1);
    expect(route.fetch).toHaveBeenCalledWith(expect.objectContaining({ maxRedirects: 0 }));
    expect(route.fulfill).not.toHaveBeenCalled();
    expect(() => f.capture.assertSafe()).toThrow();
  });
  it('follows a relative loopback redirect one hop at a time', async () => {
    const f = await captureFixture();
    const route = f.makeRoute('http://localhost:3000/redirect');
    route.fetch.mockResolvedValueOnce({ status: () => 302, headers: () => ({ location: '/ok' }), dispose: vi.fn() });
    route.fetch.mockResolvedValueOnce({ status: () => 200, headers: () => ({}), dispose: vi.fn() });
    await f.handle(route);
    expect(route.fetch).toHaveBeenNthCalledWith(2, expect.objectContaining({ url: 'http://localhost:3000/ok', maxRedirects: 0 }));
    expect(route.fulfill).toHaveBeenCalledOnce();
    expect(() => f.capture.assertSafe()).not.toThrow();
  });
  it('blocks websockets without connecting', async () => {
    const f = await captureFixture();
    const socket = { close: vi.fn(), connectToServer: vi.fn() };
    f.socket(socket);
    expect(socket.close).toHaveBeenCalledOnce();
    expect(socket.connectToServer).not.toHaveBeenCalled();
    expect(() => f.capture.assertSafe()).toThrow();
  });
});
