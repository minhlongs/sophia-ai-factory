#!/usr/bin/env node
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from 'playwright';
import { createLoopbackCaptureContext, isLoopbackUrl, resolveCaptureOutputPath } from './validate-stitch-tsx.mjs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3099';
const outputPath = (name) => resolveCaptureOutputPath(`m01-visual-verify/${name}`);
if (!isLoopbackUrl(BASE_URL)) throw new Error('NON_LOOPBACK_TARGET_URL');
mkdirSync(dirname(outputPath('capture.png')), { recursive: true });

const variants = [
  { name: 'm01-desk-light', theme: 'light', viewport: { width: 1440, height: 900 } },
  { name: 'm01-desk-dark', theme: 'dark', viewport: { width: 1440, height: 900 } },
  { name: 'm01-mob-light', theme: 'light', viewport: { width: 390, height: 844 } },
  { name: 'm01-mob-dark', theme: 'dark', viewport: { width: 390, height: 844 } },
];

async function waitForServer(url, maxRetries = 40) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const res = await fetch(`${url}/api/health`, { redirect: 'manual', signal: AbortSignal.timeout(3000) });
      if (res.ok || res.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Server at ${url} did not become ready in time`);
}

async function main() {
  await waitForServer(BASE_URL);
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });

  try {
  for (const v of variants) {
    const capture = await createLoopbackCaptureContext(browser, {
      viewport: v.viewport,
      colorScheme: v.theme,
    });
    const { context } = capture;
    await context.addInitScript((theme) => {
      window.localStorage.setItem('sophia-zen-theme', theme);
      window.localStorage.setItem('sophia_consent_v1', JSON.stringify({ necessary: true, analytics: false, marketing: false, version: 1, updatedAt: Date.now() }));
    }, v.theme);

    const page = await context.newPage();
    await page.goto(`${BASE_URL}/en`, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(800);

    const activeVariant = await page.locator('[data-stitch-variant]').first().getAttribute('data-stitch-variant');
    const metrics = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('img')];
      const brokenImgs = imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src);
      const sections = document.querySelectorAll('section').length;
      const footers = document.querySelectorAll('footer').length;
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      return { totalImgs: imgs.length, brokenImgs, sections, footers, overflow };
    });
    const outPath = resolve(OUT_DIR, `${v.name}.actual.png`);
    await page.screenshot({ path: outPath, fullPage: true });
    process.stdout.write(`${v.name}: variant=${activeVariant} sections=${metrics.sections} footers=${metrics.footers} imgs=${metrics.totalImgs} broken=${metrics.brokenImgs.length} overflow=${metrics.overflow} -> ${outPath}\n`);
    await context.close();
  }

  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});
