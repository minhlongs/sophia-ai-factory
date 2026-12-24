#!/usr/bin/env node
/**
 * Sophia Phoenix — Wave 6.1 Browser Acceptance Capture & Verification Script
 *
 * Captures all 4 visual variants (Desktop 1440x900 Dark/Light, Mobile 390x844 Dark/Light)
 * across both `vi` and `en` locales for a given batch, using isolated browser contexts.
 *
 * Usage:
 *   node scripts/wave61-browser-acceptance.mjs \
 *     --base-url http://127.0.0.1:3099 \
 *     --batch user-b1 \
 *     --out-dir plans/reports/wave61-user-b1 \
 *     --auth-role user \
 *     --email user@example.com \
 *     --password secret
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const BATCHES = {
  // Workstream F — Marketing closure (1 archetype × 4 variants = 4 variants, 8 locale-renders)
  m11: [
    { id: 'M11', route: '/[locale]/investor-room', localized: true, publicRoute: true },
  ],

  // Workstream D — User live acceptance (20 archetypes × 4 variants = 80 variants, 160 locale-renders)
  'user-b1': [
    { id: 'U02', route: '/[locale]/reset-password', localized: true, publicRoute: true },
    { id: 'U03', route: '/[locale]/agency/onboarding', localized: true, publicRoute: false },
    { id: 'U05', route: '/[locale]/dashboard/first-value', localized: true, publicRoute: false },
    { id: 'U06', route: '/[locale]/dashboard', localized: true, publicRoute: false },
    { id: 'U09', route: '/dashboard/viral-expansion', localized: false, publicRoute: false },
  ],
  'user-b2': [
    { id: 'U13', route: '/[locale]/dashboard/youtube/strategy', localized: true, publicRoute: false },
    { id: 'U14', route: '/[locale]/dashboard/youtube/calendar', localized: true, publicRoute: false },
    { id: 'U16', route: '/[locale]/dashboard/youtube/scripts', localized: true, publicRoute: false },
    { id: 'U17', route: '/[locale]/creator/studio', localized: true, publicRoute: false, containmentHold: true },
    { id: 'U20', route: '/dashboard/provenance', localized: false, publicRoute: false },
  ],
  'user-b3': [
    { id: 'U21', route: '/dashboard/repurpose', localized: false, publicRoute: false },
    { id: 'U22', route: '/dashboard/publish/schedule', localized: false, publicRoute: false },
    { id: 'U23', route: '/[locale]/dashboard/publish/queue', localized: true, publicRoute: false },
    { id: 'U24', route: '/dashboard/social-publisher', localized: false, publicRoute: false },
    { id: 'U25', route: '/affiliate/join', localized: false, publicRoute: true },
  ],
  'user-b4': [
    { id: 'U26', route: '/[locale]/affiliates', localized: true, publicRoute: false },
    { id: 'U27', route: '/[locale]/campaigns/[id]/roi', localized: true, publicRoute: false },
    { id: 'U28', route: '/[locale]/dashboard/monetization', localized: true, publicRoute: false },
    { id: 'U29', route: '/[locale]/checkout', localized: true, publicRoute: false },
    { id: 'U30', route: '/[locale]/dashboard/settings', localized: true, publicRoute: false },
  ],

  // Workstream E — Admin live acceptance (11 archetypes × 4 variants = 44 variants, 88 locale-renders)
  'admin-b1': [
    { id: 'A01', route: '/admin', localized: false, publicRoute: false },
    { id: 'A06', route: '/dashboard/admin/byok-rotation', localized: false, publicRoute: false },
    { id: 'A10', route: '/[locale]/admin/white-label', localized: true, publicRoute: false },
    { id: 'A14', route: '/admin/growth-analytics', localized: false, publicRoute: false },
    { id: 'A15', route: '/[locale]/admin/affiliate-payouts', localized: true, publicRoute: false },
    { id: 'A16', route: '/admin/deals', localized: false, publicRoute: false },
  ],
  'admin-b2': [
    { id: 'A18', route: '/admin/unit-economics', localized: false, publicRoute: false },
    { id: 'A19', route: '/admin/handover', localized: false, publicRoute: false },
    { id: 'A21', route: '/[locale]/admin/audit-vault', localized: true, publicRoute: false },
    { id: 'A23', route: '/dashboard/admin/monitoring', localized: false, publicRoute: false },
    { id: 'A27', route: '/dashboard/admin/domains', localized: false, publicRoute: false },
  ],
};

const VARIANTS = [
  { key: 'desk-dark', theme: 'dark', viewport: { width: 1440, height: 900 } },
  { key: 'desk-light', theme: 'light', viewport: { width: 1440, height: 900 } },
  { key: 'mob-dark', theme: 'dark', viewport: { width: 390, height: 844 } },
  { key: 'mob-light', theme: 'light', viewport: { width: 390, height: 844 } },
];

const LOCALES = ['vi', 'en'];

function parseArgs(argv) {
  const args = {
    baseUrl: process.env.BASE_URL || 'http://127.0.0.1:3099',
    batch: '',
    outDir: '',
    authRole: '',
    email: process.env.WAVE61_EMAIL || '',
    password: process.env.WAVE61_PASSWORD || '',
    campaignId: process.env.WAVE61_CAMPAIGN_ID || 'demo-campaign-1',
    timeoutMs: 30000,
    settleMs: 500,
  };

  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const next = argv[i + 1];
    switch (flag) {
      case '--base-url':
        args.baseUrl = next;
        i++;
        break;
      case '--batch':
        args.batch = next;
        i++;
        break;
      case '--out-dir':
        args.outDir = next;
        i++;
        break;
      case '--auth-role':
        args.authRole = next;
        i++;
        break;
      case '--email':
        args.email = next;
        i++;
        break;
      case '--password':
        args.password = next;
        i++;
        break;
      case '--campaign-id':
        args.campaignId = next;
        i++;
        break;
      case '--timeout-ms':
        args.timeoutMs = Number(next) || 30000;
        i++;
        break;
      case '--settle-ms':
        args.settleMs = Number(next) || 500;
        i++;
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(0);
      default:
        if (flag.startsWith('--')) {
          throw new Error(`Unknown CLI flag: ${flag}`);
        }
    }
  }

  if (!args.batch || !BATCHES[args.batch]) {
    throw new Error(
      `Invalid or missing --batch "${args.batch}". Valid batches: ${Object.keys(BATCHES).join(', ')}`,
    );
  }

  if (!args.authRole) {
    if (args.batch === 'm11') args.authRole = 'public';
    else if (args.batch.startsWith('admin-')) args.authRole = 'admin';
    else args.authRole = 'user';
  }

  if (!['public', 'user', 'admin'].includes(args.authRole)) {
    throw new Error(`Invalid --auth-role "${args.authRole}". Expected: public | user | admin`);
  }

  if (args.authRole !== 'public' && (!args.email || !args.password)) {
    throw new Error(
      `--email and --password (or WAVE61_EMAIL / WAVE61_PASSWORD) are required when --auth-role=${args.authRole}`,
    );
  }

  args.baseUrl = args.baseUrl.replace(/\/+$/, '');
  args.outDir = resolve(process.cwd(), args.outDir || `plans/reports/wave61-${args.batch}`);
  return args;
}

function printHelp() {
  process.stdout.write(
    [
      'Wave 6.1 Browser Acceptance Script',
      '',
      'Options:',
      '  --base-url <url>        Target server URL (default: http://127.0.0.1:3099)',
      `  --batch <id>            Required. One of: ${Object.keys(BATCHES).join(', ')}`,
      '  --out-dir <path>        Output directory for PNGs and report.json',
      '  --auth-role <role>      public | user | admin (default inferred from batch)',
      '  --email <email>         Account email (required for user/admin)',
      '  --password <password>   Account password (required for user/admin)',
      '  --campaign-id <id>      Campaign ID for U27 (default: demo-campaign-1)',
      '  --timeout-ms <ms>       Navigation timeout (default: 30000)',
      '  --settle-ms <ms>        Post-load settle delay (default: 500)',
      '',
    ].join('\n'),
  );
}

function resolveRoutePath(entry, locale, campaignId) {
  let route = entry.route;
  if (entry.localized) {
    route = route.replace('[locale]', locale);
  }
  if (route.includes('[id]')) {
    route = route.replace('[id]', encodeURIComponent(campaignId));
  }
  return route;
}

async function authenticateContext(context, baseUrl, email, password, timeoutMs) {
  const page = await context.newPage();
  try {
    // Primary path: Better Auth JSON endpoint via browser context (sets HttpOnly session cookies)
    let apiRes;
    for (let attempt = 0; attempt < 5; attempt++) {
      apiRes = await context.request.post(`${baseUrl}/api/auth/sign-in/email`, {
        data: { email, password },
        headers: {
          'content-type': 'application/json',
          origin: baseUrl,
        },
        timeout: timeoutMs,
      });
      if (apiRes.ok()) {
        return { method: 'better-auth-api', status: apiRes.status() };
      }
      if (apiRes.status() === 429 && attempt < 4) {
        const retryAfter = Number(apiRes.headers()['retry-after'] || '4');
        await new Promise((r) => setTimeout(r, Math.max(retryAfter, 3) * 1000));
        continue;
      }
      break;
    }

    // Fallback path: real /vi/login form submission
    await page.goto(`${baseUrl}/vi/login`, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    const emailInput = page.locator('input[type="email"], input[name="email"]').first();
    const passInput = page.locator('input[type="password"], input[name="password"]').first();
    await emailInput.fill(email);
    await passInput.fill(password);

    const submitBtn = page.locator('button[type="submit"]').first();
    await Promise.all([
      page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: timeoutMs }),
      submitBtn.click(),
    ]);

    return { method: 'login-form', status: 200, finalUrl: page.url() };
  } finally {
    await page.close();
  }
}

async function inspectPageMetrics(page) {
  return page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const stitchEl = document.querySelector('[data-stitch-variant]');
    const stitchVariant = stitchEl?.getAttribute('data-stitch-variant') ?? null;

    const scrollWidth = document.documentElement.scrollWidth;
    const clientWidth = document.documentElement.clientWidth;
    const horizontalOverflow = scrollWidth > clientWidth + 1;

    const imgs = [...document.querySelectorAll('img')];
    const brokenImages = imgs.filter((img) => !img.complete || img.naturalWidth === 0).length;

    const bodyFont = window.getComputedStyle(document.body).fontFamily || '';
    const h1 = document.querySelector('h1');
    const h1Font = h1 ? window.getComputedStyle(h1).fontFamily || '' : '';
    const loadedFonts = document.fonts
      ? [...document.fonts]
          .filter((f) => f.status === 'loaded')
          .map((f) => f.family.replace(/['"]/g, ''))
      : [];
    const googleSansFlexLoaded =
      /Google Sans Flex/i.test(bodyFont) ||
      /Google Sans Flex/i.test(h1Font) ||
      loadedFonts.some((f) => /Google Sans Flex/i.test(f));

    // Detect raw next-intl keys like "dashboard.title" or "common.actions.save" in visible text
    const rawKeyPattern =
      /\b(?:common|nav|auth|dashboard|admin|marketing|pricing|settings|billing|affiliates|campaigns|youtube|studio|onboarding|errors|toast|footer|header)\.[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)*\b/g;
    const visibleText = document.body?.innerText || '';
    const rawI18nMatches = [...new Set(visibleText.match(rawKeyPattern) || [])].slice(0, 20);

    const h1Text = (h1?.textContent || '').trim();
    const titleText = (document.title || '').trim();
    const is404Page =
      /\b404\b/.test(titleText) ||
      /^404\b/.test(h1Text) ||
      /This page could not be found/i.test(visibleText) ||
      /Page Not Found/i.test(h1Text) ||
      /Không tìm thấy trang/i.test(h1Text);

    return {
      stitchVariant,
      scrollWidth,
      clientWidth,
      horizontalOverflow,
      brokenImages,
      bodyFont,
      h1Font,
      googleSansFlexLoaded,
      rawI18nKeys: rawI18nMatches,
      is404Page,
    };
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const entries = BATCHES[args.batch];
  mkdirSync(args.outDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const results = [];
  const startedAt = new Date().toISOString();

  try {
    const baseOrigin = new URL(args.baseUrl).origin;
    const baseHostname = new URL(args.baseUrl).hostname;

    let sharedAuthCookies = null;
    let sharedAuthInfo = { method: 'none', status: null };

    for (const variant of VARIANTS) {
      const context = await browser.newContext({
        viewport: variant.viewport,
        colorScheme: variant.theme,
      });

      try {
        await context.addInitScript((theme) => {
          window.localStorage.setItem('sophia-zen-theme', theme);
          window.localStorage.setItem(
            'sophia_consent_v1',
            JSON.stringify({
              necessary: true,
              analytics: false,
              marketing: false,
              version: 1,
              updatedAt: 1764633600000,
            }),
          );
        }, variant.theme);

        await context.addCookies([
          {
            name: 'sophia_consent',
            value: encodeURIComponent(
              JSON.stringify({ v: 1, a: false, m: false, u: 1764633600000 }),
            ),
            domain: baseHostname,
            path: '/',
          },
        ]);

        let authInfo = { method: 'none', status: null };
        if (args.authRole !== 'public') {
          if (sharedAuthCookies) {
            await context.addCookies(sharedAuthCookies);
            authInfo = sharedAuthInfo;
          } else {
            authInfo = await authenticateContext(
              context,
              args.baseUrl,
              args.email,
              args.password,
              args.timeoutMs,
            );
            sharedAuthCookies = await context.cookies();
            sharedAuthInfo = authInfo;
          }
        }

        const page = await context.newPage();

        for (const locale of LOCALES) {
          await context.addCookies([
            {
              name: 'NEXT_LOCALE',
              value: locale,
              domain: baseHostname,
              path: '/',
            },
          ]);

          for (const entry of entries) {
            const consoleErrors = [];
            const pageErrors = [];

            const onConsole = (msg) => {
              if (msg.type() === 'error') {
                consoleErrors.push(msg.text().slice(0, 300));
              }
            };
            const onPageError = (err) => {
              pageErrors.push(String(err).slice(0, 300));
            };

            page.on('console', onConsole);
            page.on('pageerror', onPageError);

            const routePath = resolveRoutePath(entry, locale, args.campaignId);
            const requestedUrl = `${args.baseUrl}${routePath}`;
            const fileName = `${entry.id.toLowerCase()}-${locale}-${variant.key}.png`;
            const screenshotPath = resolve(args.outDir, fileName);

            let httpStatus = 0;
            let finalUrl = '';
            let navError = null;
            let metrics = {
              stitchVariant: null,
              scrollWidth: 0,
              clientWidth: 0,
              horizontalOverflow: false,
              brokenImages: 0,
              bodyFont: '',
              h1Font: '',
              googleSansFlexLoaded: false,
              rawI18nKeys: [],
              is404Page: false,
            };

            try {
              const res = await page.goto(requestedUrl, {
                waitUntil: 'domcontentloaded',
                timeout: args.timeoutMs,
              });
              httpStatus = res?.status() ?? 0;
              await page.waitForTimeout(args.settleMs);
              finalUrl = page.url();
              metrics = await inspectPageMetrics(page);
              await page.screenshot({ path: screenshotPath, fullPage: false });
            } catch (err) {
              navError = err instanceof Error ? err.message : String(err);
              finalUrl = page.url() || requestedUrl;
            } finally {
              page.off('console', onConsole);
              page.off('pageerror', onPageError);
            }

            const finalPath = finalUrl.startsWith(baseOrigin)
              ? finalUrl.slice(baseOrigin.length)
              : finalUrl;
            const unexpectedLoginRedirect =
              !entry.publicRoute && /\/login(?:[/?#]|$)/.test(finalPath);

            const stitchVariantMatches =
              Boolean(entry.containmentHold) && metrics.stitchVariant === null
                ? true
                : typeof metrics.stitchVariant === 'string' &&
                  (metrics.stitchVariant === entry.id ||
                    metrics.stitchVariant.startsWith(`${entry.id}_`) ||
                    metrics.stitchVariant.startsWith(`${entry.id}-`));

            const pass =
              !navError &&
              httpStatus === 200 &&
              !unexpectedLoginRedirect &&
              !metrics.horizontalOverflow &&
              pageErrors.length === 0 &&
              metrics.rawI18nKeys.length === 0 &&
              !metrics.is404Page &&
              stitchVariantMatches;

            results.push({
              archetypeId: entry.id,
              locale,
              variantKey: variant.key,
              theme: variant.theme,
              viewport: variant.viewport,
              authRole: args.authRole,
              authMethod: authInfo.method,
              expectedRoute: entry.route,
              requestedUrl,
              finalUrl,
              httpStatus,
              unexpectedLoginRedirect,
              stitchVariant: metrics.stitchVariant,
              stitchVariantMatches,
              is404Page: metrics.is404Page,
              horizontalOverflow: metrics.horizontalOverflow,
              scrollWidth: metrics.scrollWidth,
              clientWidth: metrics.clientWidth,
              googleSansFlexLoaded: metrics.googleSansFlexLoaded,
              bodyFont: metrics.bodyFont,
              h1Font: metrics.h1Font,
              rawI18nKeys: metrics.rawI18nKeys,
              brokenImages: metrics.brokenImages,
              consoleErrorCount: consoleErrors.length,
              consoleErrors: consoleErrors.slice(0, 10),
              pageErrorCount: pageErrors.length,
              pageErrors: pageErrors.slice(0, 10),
              navError,
              screenshotFile: fileName,
              pass,
            });
          }
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }

  const passedCount = results.filter((r) => r.pass).length;
  const failedCount = results.length - passedCount;
  const report = {
    batch: args.batch,
    baseUrl: args.baseUrl,
    authRole: args.authRole,
    startedAt,
    completedAt: new Date().toISOString(),
    summary: {
      archetypes: entries.length,
      variantsPerArchetype: VARIANTS.length,
      locales: LOCALES.length,
      totalCaptures: results.length,
      passed: passedCount,
      failed: failedCount,
      unexpectedLoginRedirects: results.filter((r) => r.unexpectedLoginRedirect).length,
      notFoundPages: results.filter((r) => r.is404Page).length,
      stitchVariantMismatches: results.filter((r) => !r.stitchVariantMatches).length,
      horizontalOverflows: results.filter((r) => r.horizontalOverflow).length,
      missingGoogleSansFlex: results.filter((r) => !r.googleSansFlexLoaded).length,
      rawI18nKeyPages: results.filter((r) => r.rawI18nKeys.length > 0).length,
      pageErrorPages: results.filter((r) => r.pageErrorCount > 0).length,
      consoleErrorPages: results.filter((r) => r.consoleErrorCount > 0).length,
    },
    results,
  };

  const reportPath = resolve(args.outDir, 'report.json');
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  process.stdout.write(
    `WAVE61_BATCH=${args.batch} passed=${passedCount}/${results.length} failed=${failedCount} report=${reportPath}\n`,
  );

  if (failedCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});
