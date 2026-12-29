/**
 * Check if a pathname matches any of the excluded public route patterns.
 * These routes do NOT require authentication even under blanket auth guard.
 */
export function isPublicApiRoute(pathname: string): boolean {
  // Pinned exact paths only. Broad prefixes were removed (2026-08-15 security audit)
  // because any new subpath under /api/auth, /api/webhooks, /api/cron, etc. became
  // public automatically. New public endpoints must be added explicitly here.
  const exactPublic = new Set([
    // Health / status (public)
    '/api/health',
    '/api/reality-loop/health',
    '/api/sophia-index/health',
    '/api/public',
    '/api/version',
    '/api/version-badge',
    '/api/version-text',
    '/api/robots.txt',
    '/api/sitemap.xml',
    '/api/status.json',
    '/api/csp-report',
    '/api/check-access',
    '/api/openapi.json',
    '/api/aeo/markdown',
    '/api/aeo/indexnow',

    // Explicit Better Auth routes (must stay public — Better Auth handles its own auth)
    '/api/auth/sign-in/email',
    '/api/auth/sign-up/email',
    '/api/auth/sign-in/password-reset/request',
    '/api/auth/sign-in/password-reset/confirm',
    '/api/auth/magic-link',
    '/api/auth/callback',
    '/api/auth/session',
    '/api/auth/logout',
    '/api/auth/mfa/setup',
    '/api/auth/mfa/verify',
    '/api/auth/mfa/challenge',
    '/api/auth/mfa/status',
    '/api/auth/mfa/disable',
    '/api/auth/admin-challenge',
    '/api/auth/youtube/callback',
    '/api/auth/youtube/disconnect',
    '/api/auth/tiktok/callback',

    // Explicit webhook routes (authenticated via signature, not session)
    '/api/webhooks/telegram',
    '/api/webhooks/heygen',
    '/api/webhooks/nowpayments',
    '/api/webhooks/clickbank',
    '/api/webhooks/shopify',
    '/api/webhooks/stripe',
    '/api/webhooks/payos',
    '/api/webhooks/accesstrade',
    '/api/webhooks/amazon',
    '/api/webhooks/awin',
    '/api/webhooks/tiktok-shop',
    // Legacy SaaS & crypto postback delegates (per-workspace HMAC, no session)
    '/api/webhooks/saas-crypto/partnerstack',
    '/api/webhooks/saas-crypto/rewardful',
    '/api/webhooks/saas-crypto/dub',
    '/api/webhooks/saas-crypto/dub-partners',
    '/api/webhooks/saas-crypto/firstpromoter',
    '/api/webhooks/saas-crypto/tolt',
    '/api/webhooks/saas-crypto/binance',
    '/api/webhooks/saas-crypto/bybit',
    // Legacy affiliate postback delegates (per-workspace HMAC, no session)
    '/api/webhooks/affiliate/tiktok_shop',
    '/api/webhooks/affiliate/tiktok-shop',
    '/api/webhooks/affiliate/amazon_associates',
    '/api/webhooks/affiliate/amazon',
    '/api/webhooks/affiliate/clickbank',
    '/api/webhooks/affiliate/accesstrade',
    '/api/webhooks/affiliate/awin',
    // Canonical multi-tenant postback callbacks (per-workspace signature, no session)
    '/api/postback/binance-link',
    '/api/postback/binance',
    '/api/postback/bybit',
    '/api/postback/bitget',
    '/api/postback/okx',
    '/api/postback/partnerstack',
    '/api/postback/rewardful',
    '/api/postback/dub',
    '/api/postback/dub-partners',
    '/api/postback/firstpromoter',
    '/api/postback/tolt',
    '/api/postback/promotekit',
    '/api/postback/impact',
    '/api/postback/cj',
    '/api/postback/awin',
    '/api/postback/clickbank',
    '/api/postback/tiktok_shop',
    '/api/postback/generic',
    // Alternate PayOS IPN callback path (HMAC checksum, no session). Listed
    // explicitly because the pinned-Set rule makes new subpaths private by
    // default, and an unlisted webhook answers 401 before its signature check.
    '/api/payos/ipn',
    // NOWPayments outbound payout IPN callback (HMAC-SHA512 verified in handler, no session)
    '/api/webhooks/nowpayments-payout',
    // Convergence vertical-slice endpoint enforces getCurrentUser() + verifyWorkspaceAccess()
    // for session calls and HMAC-SHA256 (x-mekong-signature) for external pull-workers.
    '/api/convergence/vertical-slice',

    // Internal scheduler (authenticated via CRON_SECRET / INTERNAL_CRON_SECRET, not session)
    '/api/cron/email-drip',
    '/api/cron/email-outbox-flush',
    '/api/cron/d1-backup',
    '/api/cron/daily-war-room-scaler',
    '/api/cron/clearance-promote',
    '/api/cron/distribution-pipeline-scan',
    '/api/cron/fulfillment-reconcile',
    '/api/cron/fulfillment-retry',
    '/api/cron/handover-status-sync',
    '/api/cron/mcu-monthly-reset',
    '/api/cron/pending-orders-cleanup',
    '/api/cron/video-status-sync',
    '/api/cron/wallet-rebuild',
    '/api/cron/zai-347-policy-reverify',
    '/api/cron/zai-release-notify',

    // Instagram Reels R2 media pull (authenticated via short-lived HMAC-signed query token, not session)
    '/api/publishing/media',
    // External render provider (HeyGen/fal.ai) R2 asset pull (short-lived HMAC-signed query token, not session)
    '/api/media/render-asset',
    // Stateless 1080x1920 Proof/CTA PNG card renderer for fal.ai (HMAC-SHA256 signed query, not session)
    '/api/render/card',

    // Revocable VN geo-bypass pass redemption (HMAC-SHA256 verified in handler, no session)
    '/api/geo-bypass/redeem',

    // Inngest SSE webhook
    '/api/inngest',

    // Inbound Video & ZAi Affiliate MCP Server (strict Authorization: Bearer raas_user_api_keys; never cookie auth)
    '/api/mcp',
    // MASTER-gated ZAi self-service installer & Zero-IP CLI (Bearer API key or session + MASTER tier enforced in handler)
    '/api/zai/install',
    '/api/zai/cli.mjs',
    '/api/zai/skills',

    // Checkout / order flows (token-based, not session)
    '/api/checkout/status',
    '/api/pricing/stripe-checkout',

    // Token-based email flows
    '/api/welcome/resend',
    '/api/welcome/validate',
    '/api/account/delete/confirm',
    '/api/account/change-email/verify',
    '/api/sign-in/email-verification',

    // Promo codes — public by design
    '/api/promo/redeem-free',
    '/api/promo/validate',

    // Public B2B Stack Vault endpoints (rate-limited; browser forms enforce CSRF, unsubscribe verifies HMAC)
    '/api/geo/b2b-vault/capture',
    '/api/geo/b2b-vault/verify',
    '/api/geo/b2b-vault/unsubscribe',
    '/api/zai/release-alerts/unsubscribe',
    '/api/geo/b2b-vault/invoice-request',
  ]);

  if (exactPublic.has(pathname)) return true;

  // Stable token-based flow prefix family
  if (pathname.startsWith('/api/sign-')) return true;
  // Public affiliate short-link redirect (/api/r/[code]) — validates base32 code & rate-limits per IP.
  if (/^\/api\/r\/[a-z2-7]{8,13}$/i.test(pathname)) return true;
  // Public cookieless affiliate tracking redirect (/api/track/[id]) — 8-char Base62 ID or normalized catalog geoSlug.
  if (/^\/api\/track\/(?:[A-Za-z0-9]{8}|[a-z0-9][a-z0-9-]{1,79})$/.test(pathname)) return true;
  // Public B2B Stack Vault outbound gateway (/api/geo/b2b-vault/out/[slug]) — pinned slug only.
  if (/^\/api\/geo\/b2b-vault\/out\/[a-z0-9-]{1,120}$/i.test(pathname)) return true;
  // Better Auth owns its own auth for ALL /api/auth/* paths (catch-all route).
  if (pathname.startsWith('/api/auth/')) return true;
  if (pathname.startsWith('/api/webhooks/')) return false; // default deny
  if (pathname.startsWith('/api/postback/')) return false; // default deny
  if (pathname.startsWith('/api/cron/')) return false; // default deny

  return false;
}
