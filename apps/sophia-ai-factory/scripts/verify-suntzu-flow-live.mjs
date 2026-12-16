#!/usr/bin/env node
/**
 * Live-Proof Verifier for the Sun Tzu Niche Video Campaign Flow (B1)
 *
 * Exercises the real Sun Tzu pipeline (`POST /api/niche-campaigns/dispatch` ->
 * CEO approval -> Miếu Toán -> `/api/track/{id}` 302 attribution) using the
 * tenant's ALREADY STORED BYOK keys. NEVER writes or overwrites BYOK keys.
 *
 * Usage:
 *   # Zero-spend preflight (verifies /api/version SHA + login + API readiness):
 *   SOPHIA_LIVE_PREFLIGHT_ONLY=1 \
 *   SOPHIA_LIVE_BASE_URL=https://sophia-ai-factory.minhlong-rice.workers.dev \
 *   SOPHIA_LIVE_EMAIL=... SOPHIA_LIVE_PASSWORD=... \
 *   node scripts/verify-suntzu-flow-live.mjs
 *
 *   # Full real-provider run (spends creator BYOK render credits & publishes):
 *   SOPHIA_LIVE_CONFIRM=run-real-provider-flow \
 *   SOPHIA_LIVE_TEST_TENANT=1 \
 *   SOPHIA_LIVE_AFFILIATE_CODE=YOUR_OWN_CODE \
 *   SOPHIA_LIVE_EVIDENCE_PATH=/tmp/suntzu-live-evidence.json \
 *   node scripts/verify-suntzu-flow-live.mjs
 */

import { writeFileSync } from 'node:fs';

const BASE_URL = (
  process.env.SOPHIA_LIVE_BASE_URL ||
  'https://sophia-ai-factory.minhlong-rice.workers.dev'
).replace(/\/+$/, '');
const EXPECTED_SHA = (process.env.SOPHIA_LIVE_EXPECTED_SHA || '').trim();
const EMAIL = (process.env.SOPHIA_LIVE_EMAIL || '').trim();
const PASSWORD = process.env.SOPHIA_LIVE_PASSWORD || '';
const PREFLIGHT_ONLY = process.env.SOPHIA_LIVE_PREFLIGHT_ONLY === '1';
const CONFIRM_REAL = process.env.SOPHIA_LIVE_CONFIRM === 'run-real-provider-flow';
const TEST_TENANT = process.env.SOPHIA_LIVE_TEST_TENANT === '1';
const ALLOW_PRODUCTION = process.env.SOPHIA_LIVE_ALLOW_PRODUCTION === '1';
const EVIDENCE_PATH = (process.env.SOPHIA_LIVE_EVIDENCE_PATH || '').trim();

const AFFILIATE_CODE = (process.env.SOPHIA_LIVE_AFFILIATE_CODE || '').trim();
const PRIVACY_STATUS = (process.env.SOPHIA_LIVE_PRIVACY_STATUS || 'public').trim();
const PRODUCT_NAME = process.env.SOPHIA_LIVE_PRODUCT_NAME || 'Linear App';
const PRODUCT_URL = process.env.SOPHIA_LIVE_PRODUCT_URL || 'https://linear.app';
const COMMISSION_TERMS =
  process.env.SOPHIA_LIVE_COMMISSION_TERMS || '30% Recurring MRR for 12 months (PartnerStack)';
const ESTIMATED_COMMISSION_USD = Number(process.env.SOPHIA_LIVE_ESTIMATED_COMMISSION_USD || '30');
const MAX_RENDER_COST_CENTS = Number(process.env.SOPHIA_LIVE_MAX_RENDER_COST_CENTS || '250');

function fail(message, evidence) {
  if (EVIDENCE_PATH && evidence) {
    writeFileSync(EVIDENCE_PATH, `${JSON.stringify({ ...evidence, ok: false, error: message }, null, 2)}\n`);
  }
  console.error(`[verify-suntzu-flow-live] FAIL: ${message}`);
  process.exit(1);
}

function extractCookies(response) {
  const setCookies =
    typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : (response.headers.get('set-cookie') ? [response.headers.get('set-cookie')] : []);
  return setCookies
    .map((raw) => raw.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

async function run() {
  const evidence = {
    startedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    mode: PREFLIGHT_ONLY ? 'preflight_only' : 'real_provider_flow',
    byokKeysMutated: false,
    steps: {},
  };

  if (!EMAIL || !PASSWORD) {
    fail('SOPHIA_LIVE_EMAIL and SOPHIA_LIVE_PASSWORD must be set in environment.', evidence);
  }

  if (!PREFLIGHT_ONLY) {
    if (!CONFIRM_REAL) {
      fail('Real run requires SOPHIA_LIVE_CONFIRM=run-real-provider-flow (or set SOPHIA_LIVE_PREFLIGHT_ONLY=1).', evidence);
    }
    if (!TEST_TENANT && !ALLOW_PRODUCTION) {
      fail('Set SOPHIA_LIVE_TEST_TENANT=1 (recommended) or SOPHIA_LIVE_ALLOW_PRODUCTION=1 to acknowledge production spend.', evidence);
    }
    if (!AFFILIATE_CODE) {
      fail('SOPHIA_LIVE_AFFILIATE_CODE is required for creator-direct attribution (no demo placeholders).', evidence);
    }
  }

  // Step 1: Verify deployed /api/version SHA
  const versionRes = await fetch(`${BASE_URL}/api/version`);
  if (!versionRes.ok) {
    fail(`/api/version returned HTTP ${versionRes.status}`, evidence);
  }
  const versionJson = await versionRes.json();
  evidence.steps.version = {
    status: versionRes.status,
    shortSha: versionJson.shortSha ?? null,
    deployedAt: versionJson.deployedAt ?? null,
  };
  if (EXPECTED_SHA && versionJson.shortSha !== EXPECTED_SHA) {
    fail(`Deployed shortSha (${versionJson.shortSha}) != expected (${EXPECTED_SHA})`, evidence);
  }

  // Step 2: Sign in via Better Auth email/password (never logs credentials or session cookie)
  const signInRes = await fetch(`${BASE_URL}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE_URL },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!signInRes.ok) {
    fail(`Sign-in failed with HTTP ${signInRes.status}`, evidence);
  }
  const cookieHeader = extractCookies(signInRes);
  if (!cookieHeader) {
    fail('Sign-in succeeded but returned no session cookie.', evidence);
  }
  const signInJson = await signInRes.json().catch(() => ({}));
  const workspaceId = (process.env.SOPHIA_LIVE_WORKSPACE_ID || signInJson?.user?.id || '').trim();
  if (!workspaceId) {
    fail('Could not resolve workspaceId from sign-in response; set SOPHIA_LIVE_WORKSPACE_ID.', evidence);
  }
  evidence.steps.auth = { ok: true, status: signInRes.status };

  // Step 3: Read-only readiness check on approvals endpoint (confirms authenticated tenant access)
  const approvalsRes = await fetch(
    `${BASE_URL}/api/campaign-approvals?workspaceId=${encodeURIComponent(workspaceId)}&limit=1`,
    {
      headers: { Cookie: cookieHeader },
    },
  );
  if (!approvalsRes.ok) {
    fail(`GET /api/campaign-approvals failed with HTTP ${approvalsRes.status}`, evidence);
  }
  evidence.steps.approvalsReadiness = { ok: true, status: approvalsRes.status };

  if (PREFLIGHT_ONLY) {
    evidence.completedAt = new Date().toISOString();
    evidence.ok = true;
    if (EVIDENCE_PATH) {
      writeFileSync(EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`);
    }
    console.log(JSON.stringify(evidence, null, 2));
    return;
  }

  // Step 4: Dispatch Sun Tzu campaign via authenticated REST API (uses stored BYOK keys only)
  const dispatchRes = await fetch(`${BASE_URL}/api/niche-campaigns/dispatch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader,
      Origin: BASE_URL,
    },
    body: JSON.stringify({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: PRODUCT_NAME,
      productUrl: PRODUCT_URL,
      jurisdiction: 'GLOBAL',
      affiliateCode: AFFILIATE_CODE,
      commissionTerms: COMMISSION_TERMS,
      estimatedCommissionUsd: ESTIMATED_COMMISSION_USD,
      maxRenderCostCents: MAX_RENDER_COST_CENTS,
      privacyStatus: PRIVACY_STATUS,
      locale: 'en',
    }),
  });
  const dispatchJson = await dispatchRes.json().catch(() => ({}));
  if (!dispatchRes.ok || !dispatchJson.success || !dispatchJson.data?.approvalId) {
    fail(
      `POST /api/niche-campaigns/dispatch failed (HTTP ${dispatchRes.status}): ${dispatchJson.error ?? dispatchJson.code ?? 'unknown'}`,
      evidence,
    );
  }
  const { planId, approvalId, trackingLinkId, trackedUrl } = dispatchJson.data;
  evidence.steps.dispatch = {
    status: dispatchRes.status,
    planId,
    approvalId,
    trackingLinkId: trackingLinkId ?? null,
    trackedUrl,
  };

  // Step 5: Approve campaign via CEO Approval API (PATCH triggers continuation -> Miếu Toán -> Render)
  const approveRes = await fetch(`${BASE_URL}/api/campaign-approvals/${encodeURIComponent(approvalId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader,
      Origin: BASE_URL,
    },
    body: JSON.stringify({ action: 'approve' }),
  });
  const approveJson = await approveRes.json().catch(() => ({}));
  evidence.steps.approval = {
    status: approveRes.status,
    continuation: approveJson.continuation ?? null,
    continuationCode: approveJson.continuationCode ?? null,
  };
  if (approveRes.status !== 200 || approveJson.continuation !== 'sent') {
    fail(
      `PATCH /api/campaign-approvals/${approvalId} failed to send continuation (HTTP ${approveRes.status}, continuation=${approveJson.continuation ?? 'unknown'}, code=${approveJson.continuationCode ?? approveJson.error ?? 'unknown'})`,
      evidence,
    );
  }

  // Step 6: Verify first-party `/api/track/{id}` redirect records click & preserves sub_id
  if (trackingLinkId) {
    const trackRes = await fetch(`${BASE_URL}/api/track/${encodeURIComponent(trackingLinkId)}`, {
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/126.0',
      },
    });
    const location = trackRes.headers.get('location') || '';
    if (trackRes.status !== 302 || !location.includes(trackingLinkId)) {
      fail(
        `GET /api/track/${trackingLinkId} expected 302 with sub_id=${trackingLinkId}, got ${trackRes.status} (${location})`,
        evidence,
      );
    }
    evidence.steps.trackingRedirect = {
      status: trackRes.status,
      locationHost: new URL(location).host,
      hasSubId: location.includes(trackingLinkId),
    };
  }

  evidence.completedAt = new Date().toISOString();
  evidence.ok = true;
  if (EVIDENCE_PATH) {
    writeFileSync(EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`);
  }
  console.log(JSON.stringify(evidence, null, 2));
}

run().catch((err) => {
  fail(err instanceof Error ? err.message : String(err), null);
});
