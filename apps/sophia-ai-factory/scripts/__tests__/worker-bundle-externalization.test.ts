/**
 * Cloudflare Worker bundle externalization & Stage 2c esbuild regression test.
 *
 * Historical bugs:
 *   1. deploy.yml run 48609476280 Stage 2c OpenNext esbuild failed with:
 *      `ERROR: Could not resolve "ioredis"` and `ERROR: Could not resolve "redis"`
 *      inside a Turbopack server chunk bundling `bottleneck` (`eval("require")("ioredis")`
 *      / `eval("require")("redis")`) after PR #417 removed unused `ioredis`/`redis` deps.
 *   2. deploy.yml run 48491960833 exceeded Cloudflare Workers 10.0 MiB gzip upload
 *      budget (10.20 MiB) because Turbopack duplicated `better-auth` (6x), `telegraf`
 *      (2x), and `zod` (10x) across SSR/RSC/route chunks.
 *
 * This test reads the REAL `next.config.ts`, `open-next.config.ts`,
 * `src/seed/db/redis-stub.ts`, and `node_modules/bottleneck/light.js` to prevent
 * regressions in Stage 2c esbuild resolution and bundle deduplication.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Redis as RedisStub } from '../../src/seed/db/redis-stub';

function findAppRoot(): string {
  let dir = resolve(process.cwd());
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(resolve(dir, 'next.config.ts')) && existsSync(resolve(dir, 'open-next.config.ts'))) {
      return dir;
    }
    const candidate = resolve(dir, 'apps/sophia-ai-factory');
    if (existsSync(resolve(candidate, 'next.config.ts'))) {
      return candidate;
    }
    dir = resolve(dir, '..');
  }
  throw new Error('Could not locate apps/sophia-ai-factory containing next.config.ts');
}

const APP_ROOT = findAppRoot();
const NEXT_CONFIG_PATH = resolve(APP_ROOT, 'next.config.ts');
const OPEN_NEXT_CONFIG_PATH = resolve(APP_ROOT, 'open-next.config.ts');
const REDIS_STUB_PATH = resolve(APP_ROOT, 'src/seed/db/redis-stub.ts');

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

function extractDelimitedBlock(source: string, anchor: RegExp, openChar: string, closeChar: string): string {
  const cleaned = stripComments(source);
  const match = anchor.exec(cleaned);
  if (!match) {
    throw new Error(`Could not locate block matching ${anchor}`);
  }
  const start = match.index + match[0].length;
  let depth = 1;
  let i = start;
  while (i < cleaned.length && depth > 0) {
    const ch = cleaned[i];
    if (ch === openChar) depth += 1;
    else if (ch === closeChar) depth -= 1;
    i += 1;
  }
  return cleaned.slice(start, i - 1);
}

function extractStringLiterals(block: string): Set<string> {
  const values = new Set<string>();
  for (const match of block.matchAll(/['"]([^'"]+)['"]/g)) {
    values.add(match[1]);
  }
  return values;
}

describe('Cloudflare Worker bundle externalization & Stage 2c esbuild guards', () => {
  const nextConfigSource = readFileSync(NEXT_CONFIG_PATH, 'utf8');
  const openNextConfigSource = readFileSync(OPEN_NEXT_CONFIG_PATH, 'utf8');

  it('aliases Redis clients to redis-stub and bottleneck to bottleneck/light in Turbopack & Webpack', () => {
    expect(existsSync(REDIS_STUB_PATH)).toBe(true);

    const turbopackBlock = extractDelimitedBlock(nextConfigSource, /turbopack:\s*\{/, '{', '}');
    const resolveAliasBlock = extractDelimitedBlock(turbopackBlock, /resolveAlias:\s*\{/, '{', '}');

    expect(resolveAliasBlock).toMatch(/['"]@upstash\/redis['"]\s*:\s*['"]\.\/src\/seed\/db\/redis-stub\.ts['"]/);
    expect(resolveAliasBlock).toMatch(/['"]?ioredis['"]?\s*:\s*['"]\.\/src\/seed\/db\/redis-stub\.ts['"]/);
    expect(resolveAliasBlock).toMatch(/['"]?redis['"]?\s*:\s*['"]\.\/src\/seed\/db\/redis-stub\.ts['"]/);
    expect(resolveAliasBlock).toMatch(/['"]?bottleneck['"]?\s*:\s*['"]bottleneck\/light['"]/);

    const cleanedNext = stripComments(nextConfigSource);
    expect(cleanedNext).toMatch(/alias\[['"]@upstash\/redis['"]\]\s*=\s*redisStub/);
    expect(cleanedNext).toMatch(/alias\[['"]ioredis['"]\]\s*=\s*redisStub/);
    expect(cleanedNext).toMatch(/alias\[['"]redis['"]\]\s*=\s*redisStub/);
    expect(cleanedNext).toMatch(/alias\[['"]bottleneck['"]\]\s*=\s*['"]bottleneck\/light['"]/);
  });

  it('externalizes deduplicated heavy server packages in next.config.ts without conflicting with resolveAlias or transpilePackages', () => {
    const externalBlock = extractDelimitedBlock(nextConfigSource, /serverExternalPackages:\s*\[/, '[', ']');
    const externals = extractStringLiterals(externalBlock);

    const requiredExternals = [
      '@redis/client',
      '@upstash/redis',
      'better-auth',
      '@better-auth/passkey',
      '@better-auth/core',
      '@better-auth/kysely-adapter',
      'telegraf',
      'zod',
      'inngest',
      'stripe',
      'posthog-js',
    ];

    for (const pkg of requiredExternals) {
      expect(externals.has(pkg), `serverExternalPackages must include '${pkg}'`).toBe(true);
    }

    // ioredis/redis must stay exclusively in resolveAlias -> redis-stub.ts so future
    // Next.js upgrades cannot let serverExternalPackages bypass resolveAlias.
    expect(externals.has('ioredis')).toBe(false);
    expect(externals.has('redis')).toBe(false);

    // recharts conflicts with Next.js transpilePackages under Turbopack.
    expect(externals.has('recharts')).toBe(false);
  });

  it('keeps Redis client parity in open-next.config.ts default and middleware external lists', () => {
    const defaultSectionIdx = openNextConfigSource.indexOf('default:');
    const middlewareSectionIdx = openNextConfigSource.indexOf('middleware:');
    expect(defaultSectionIdx).toBeGreaterThan(-1);
    expect(middlewareSectionIdx).toBeGreaterThan(defaultSectionIdx);

    const defaultExternals = extractStringLiterals(
      extractDelimitedBlock(
        openNextConfigSource.slice(defaultSectionIdx, middlewareSectionIdx),
        /external:\s*\[/,
        '[',
        ']',
      ),
    );
    const middlewareExternals = extractStringLiterals(
      extractDelimitedBlock(
        openNextConfigSource.slice(middlewareSectionIdx),
        /external:\s*\[/,
        '[',
        ']',
      ),
    );

    for (const pkg of ['@upstash/redis', '@redis/client', 'ioredis', 'redis']) {
      expect(defaultExternals.has(pkg), `default.override.external must include "${pkg}"`).toBe(true);
      expect(middlewareExternals.has(pkg), `middleware.override.external must include "${pkg}"`).toBe(true);
    }
  });

  it('resolves bottleneck/light with zero runtime require("ioredis") or require("redis") calls', () => {
    const require = createRequire(resolve(APP_ROOT, 'package.json'));
    const lightPath = require.resolve('bottleneck/light');
    const lightSource = readFileSync(lightPath, 'utf8');

    expect(lightSource).not.toMatch(/require\(\s*['"]ioredis['"]\s*\)/);
    expect(lightSource).not.toMatch(/require\(\s*['"]redis['"]\s*\)/);
  });

  it('provides a safe no-op Redis stub that never throws if invoked at runtime', async () => {
    const stub = new RedisStub({ url: 'redis://unused' });
    await expect(stub.get('k')).resolves.toBeNull();
    await expect(stub.set('k', 'v')).resolves.toBe(true);
    await expect(stub.del('k')).resolves.toBe(1);
    await expect(stub.keys('*')).resolves.toEqual([]);
  });
});
