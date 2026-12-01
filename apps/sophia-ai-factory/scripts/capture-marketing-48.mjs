#!/usr/bin/env node
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from 'playwright';
import { createLoopbackCaptureContext, isLoopbackUrl, resolveCaptureOutputPath } from './validate-stitch-tsx.mjs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3099';
const outputPath = (name) => resolveCaptureOutputPath(`marketing-48-visual-verify/${name}`);
if (!isLoopbackUrl(BASE_URL)) throw new Error('NON_LOOPBACK_TARGET_URL');
mkdirSync(dirname(outputPath('capture.png')), { recursive: true });

const ROUTES = [
  { id: 'm01', path: '/en' },
  { id: 'm02', path: '/en/features' },
  { id: 'm03', path: '/en/ai-video' },
  { id: 'm04', path: '/en/solutions' },
  { id: 'm05', path: '/en/features#workflow' },
  { id: 'm06', path: '/en/benchmarks' },
  { id: 'm07', path: '/en/blog' },
  { id: 'm08', path: '/en/pricing' },
  { id: 'm09', path: '/en/guide' },
  { id: 'm10', path: '/en/privacy' },
  { id: 'm11', path: '/investor-room' },
  { id: 'm12', path: '/en/terms' },
];

const VARIANTS = [
  { key: 'desk-light', theme: 'light', viewport: { width: 1440, height: 900 } },
  { key: 'desk-dark', theme: 'dark', viewport: { width: 1440, height: 900 } },
  { key: 'mob-light', theme: 'light', viewport: { width: 390, height: 844 } },
  { key: 'mob-dark', theme: 'dark', viewport: { width: 390, height: 844 } },
];

async function main() {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  let passed = 0;
  let total = 0;
  let brokenTotal = 0;
  let overflowTotal = 0;

  try {
  for (const v of VARIANTS) {
    const capture = await createLoopbackCaptureContext(browser, { viewport: v.viewport, colorScheme: v.theme });
    const { context } = capture;
    await context.addInitScript((theme) => {
      window.localStorage.setItem('sophia-zen-theme', theme);
      window.localStorage.setItem('sophia_consent_v1', JSON.stringify({ essential: true, analytics: false, updatedAt: '2026-12-01T00:00:00Z' }));
    }, v.theme);
    const page = await context.newPage();

    for (const r of ROUTES) {
      total++;
      const res = await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(450);
      const metrics = await page.evaluate(() => {
        const el = document.querySelector('[data-stitch-variant]');
        const imgs = [...document.querySelectorAll('img')];
        const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).length;
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        return { variant: el?.getAttribute('data-stitch-variant') ?? null, broken, overflow };
      });
      const outPath = outputPath(`${r.id}-${v.key}.actual.png`);
      await page.screenshot({ path: outPath, fullPage: false });
      const ok = res?.status() === 200 && Boolean(metrics.variant);
      if (ok) passed++;
      brokenTotal += metrics.broken;
      if (metrics.overflow) overflowTotal++;
    }
    await context.close();
  }

  } finally {
    await browser.close();
  }
  process.stdout.write(`MARKETING_48_VERIFY: passed=${passed}/${total} brokenImgs=${brokenTotal} overflows=${overflowTotal}\n`);
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});
