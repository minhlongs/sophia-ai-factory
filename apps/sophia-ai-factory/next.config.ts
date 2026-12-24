import type { NextConfig } from "next";
import type { Configuration } from "webpack";
import path from 'node:path';
import os from 'node:os';
import createNextIntlPlugin from 'next-intl/plugin';
import withBundleAnalyzer from '@next/bundle-analyzer';
import withPWAInit from '@ducanh2912/next-pwa';
import { withSentryConfig } from '@sentry/nextjs';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';
// CSP is now injected per-request by middleware (nonce-based).
// buildCSPHeader import intentionally removed from next.config.ts.

const withNextIntl = createNextIntlPlugin('./src/i18n.ts');

const withAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

const withPWA = withPWAInit({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development' || process.env.SKIP_PWA === '1',
  register: true,
});

const nextConfig: NextConfig = {
  /* config options here */
  output: 'standalone',
  outputFileTracingRoot: path.resolve(__dirname),
  // Replace Redis clients with stub and bottleneck with its zero-Redis light build
  // to avoid uncrypto/ioredis/redis bundling failures on Cloudflare Workers
  // (Redis not used in production on Sophia — features disabled via env)
  turbopack: {
    resolveAlias: {
      '@upstash/redis': './src/seed/db/redis-stub.ts',
      ioredis: './src/seed/db/redis-stub.ts',
      redis: './src/seed/db/redis-stub.ts',
      bottleneck: 'bottleneck/light',
    },
  },
  webpack: (config: Configuration) => {
    const alias = config.resolve!.alias as Record<string, string>;
    const redisStub = path.resolve(__dirname, 'src/seed/db/redis-stub.ts');
    alias['@upstash/redis'] = redisStub;
    alias['ioredis'] = redisStub;
    alias['redis'] = redisStub;
    alias['bottleneck'] = 'bottleneck/light';
    return config;
  },
  // M1 16GB workaround: reactCompiler doubles webpack memory pressure. Disable when SKIP_RC=1.
  reactCompiler: process.env.SKIP_RC === '1' ? false : true,
  serverExternalPackages: [
    // Pure client-side libs — traced into server bundle by nft but never
    // executed on the server. Externalizing lets OpenNext's emptyClientSidePackages
    // plugin stub them safely, reducing the workerd module compilation footprint.
    'html2canvas', 'jszip', 'framer-motion',
    'd3', 'd3-*',
    // DB clients incompatible with Cloudflare Workers (no node:fs)
    'better-sqlite3',
    // Better Auth — externalized so Turbopack does not duplicate better-auth
    // across SSR/RSC/route chunks and esbuild bundles a single copy while
    // resolving workerd-conditional sub-path exports.
    'better-auth',
    '@better-auth/passkey',
    '@better-auth/kysely-adapter',
    '@better-auth/core',
    // Packages duplicated across Turbopack SSR/route chunks — externalizing
    // lets OpenNext esbuild bundle each once instead of N copies.
    'telegraf',
    'zod',
    'inngest',
    'stripe',
    'posthog-js',
    // Sentry — heavy SDK, runtime-only; source maps optional per no-tech doctrine
    '@sentry/nextjs',
    '@sentry/node',
    '@sentry/core',
    '@sentry/react',
    // LangChain / LangGraph — heavy graph runtime, not needed in worker bundle
    '@langchain/langgraph',
    '@langchain/core',
    // Firebase — client-only SDK, never executes on server
    '@firebase/firestore',
    '@firebase/app',
    // Redis client externalization — ioredis/redis are aliased to redis-stub.ts
    // above (single resolution path; not listed here so serverExternalPackages
    // can never bypass turbopack.resolveAlias on future Next.js upgrades).
    '@redis/client',
    '@upstash/redis',
    // Hapi — only used in test utilities, not production code paths
    '@hapi/hapi',
    // Google GenAI — client-only SDK
    '@google/genai',
    // OpenTelemetry — instrumentation only, not needed in worker
    '@opentelemetry/api',
    '@opentelemetry/sdk-node',
    '@opentelemetry/resources',
    '@opentelemetry/semantic-conventions',
    '@opentelemetry/instrumentation',
    '@opentelemetry/exporter-trace-otlp-grpc',
    '@opentelemetry/exporter-trace-otlp-http',
    '@opentelemetry/auto-instrumentations-node',
    // uncrypto — used by @upstash/redis; externalize to avoid workerd crypto.web.mjs resolution failure
    'uncrypto',
  ],
  // Gated by scripts/deploy-with-sha.sh Step 0.5 (`npm run type-check`).
  // Next's in-build typecheck is redundant once the gate runs — and was the
  // M1 16GB OOM trigger during deploy:full. Removing it from the inner build
  // requires the deploy script to enforce tsc --noEmit BEFORE next build.
  typescript: {
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'v5.airtableusercontent.com', // Allow Airtable attachments
      },
      {
        protocol: 'https',
        hostname: '*.r2.dev', // Allow Cloudflare R2 public buckets
      }
    ],
  },
  // Auth aliases — /signup intentionally NOT redirected: [locale]/signup/page.tsx
  // handles it with query-param preservation (affiliate refs, tab=signup).
  // A blanket next.config redirect strips locale AND query params.
  redirects() {
    return [
      // Root redirect to default locale (vi) - REMOVED: causes redirect loop with middleware
      // Auth aliases
      { source: '/sign-up', destination: '/register', permanent: false, locale: false },
      { source: '/signin', destination: '/login', permanent: false, locale: false },
      // Settings
      { source: '/settings', destination: '/dashboard/settings', permanent: true },
      { source: '/settings/security', destination: '/settings/security/mfa', permanent: false },
      // Misc
      { source: '/chat', destination: '/dashboard', permanent: false },
      { source: '/templates', destination: '/dashboard/create', permanent: false },
      { source: '/debug', destination: '/dashboard/system-health', permanent: false },
      { source: '/app', destination: '/dashboard', permanent: false },
      // Docs & help — handled in middleware.ts (locale-aware redirects needed on CF Workers)
      // Landing
      { source: '/about', destination: '/', permanent: false },
      { source: '/contact', destination: '/', permanent: false },
      // Locale prefix always present via next-intl localePrefix: 'always'.
    ];
  },
  rewrites() {
    return [
      { source: '/r/:code', destination: '/api/r/:code', locale: false },
      { source: '/:locale(vi|en)/r/:code', destination: '/api/r/:code', locale: false },
      { source: '/:locale(vi|en)/:slug*.md', destination: '/api/aeo/markdown?path=/:locale/:slug*&locale=:locale', locale: false },
      { source: '/:slug*.md', destination: '/api/aeo/markdown?path=/:slug*', locale: false },
    ];
  },
  headers() {
    return [
      // Immutable cache for hashed static assets (CDN Layer 9)
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      // CDN cache for public marketing pages (s-maxage=60, stale-while-revalidate=600).
      // Auth-gated routes (/dashboard/*, /auth/*, /onboarding/*, /welcome/*) keep Cloudflare default no-store.
      {
        source: '/(|en|vi)(|/pricing|/guide|/guide/:path*|/blog|/blog/:path*|/privacy|/terms|/status|/affiliate-discovery)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=60, stale-while-revalidate=600',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload'
          },
          {
            key: 'X-XSS-Protection',
            value: '0'
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin'
          },
          // Content-Security-Policy is set per-request by middleware (nonce-based).
          // Removed from static headers — middleware is the single source of truth.
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()'
          }
        ]
      },
      {
        source: '/stitch/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
        ],
      }
    ];
  },
};

const composedConfig = withPWA(withAnalyzer(withNextIntl(nextConfig)));

// Skip Sentry build-time wrapping when SKIP_SENTRY_BUILD=1 (M1 16GB OOM workaround).
// Runtime SDK still loads via sentry.*.config.ts — error capture unaffected.
// Per sophia-no-tech-doctrine.md, source-map upload is explicitly OPTIONAL — but
// warn loudly when this is set during a production NODE_ENV build so accidental
// silent regression in observability is visible.
if (process.env.NODE_ENV === 'production' && process.env.SKIP_SENTRY_BUILD === '1') {
   
  console.warn('[next.config] SKIP_SENTRY_BUILD=1 in production build — source maps will NOT be uploaded; prod stack traces will be minified.');
}
const finalConfig = process.env.SKIP_SENTRY_BUILD === '1'
  ? composedConfig
  : withSentryConfig(composedConfig, {
  // Sentry build-time options
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // Don't print Sentry logs during build (reduce CI noise)
  silent: true,
  // Upload source maps to Sentry then strip from bundle (fail-fast on upload errors)
  sourcemaps: {},
  // Upload wider set of client-side source maps
  widenClientFileUpload: true,
  // Disable telemetry in CI builds; Sentry v8 auto-skips plugin in dev
  telemetry: false,
  // Note: The plugin's default behavior is to throw on upload errors (fail-fast).
  // No explicit `throwOnError` option exists; errors propagate naturally.
});

// Initialize the OpenNext Cloudflare dev context so that getCloudflareContext()
// (and therefore the D1 binding via __cloudflare-context__) is populated during
// `next dev`. Without this call, the edge chunk (middleware/proxy) receives an
// empty CF context and every D1-backed check fail-closes (429).
// The function is async and intentionally not awaited — it bootstraps the
// context for the dev server; see @opennextjs/cloudflare docs.
// `persist` points getPlatformProxy() at the wrangler state dir so the dev
// D1 binding is the SAME sqlite file that `wrangler d1 execute --local` uses.
// Without it, every `next dev` start gets a fresh empty in-memory D1 with no
// schema, and every D1-backed check (rate limits, signals_events, tag cache)
// fail-closes — e.g. /api/health returns 429 because the rate_limits table
// doesn't exist. Production is unaffected (it reads __env__.DB directly).
// The path is absolute because a relative path resolves from the OpenNext
// internal module location and misses the real state dir.
if (process.env.NODE_ENV === 'development') {
  void initOpenNextCloudflareForDev({
    persist: { path: path.join(os.homedir(), '.wrangler/state/v3') },
  }).catch(() => {
    // Non-fatal if local dev platform proxy fails to initialize
  });
}

export default finalConfig;
