#!/usr/bin/env node
/**
 * Live-Proof Verifier for the Sun Tzu Niche Video Campaign Flow
 *
 * Exercises the real Sun Tzu pipeline (`POST /api/niche-campaigns/dispatch` ->
 * CEO approval -> Miếu Toán -> `/api/track/{id}` 302 attribution -> pipeline milestones)
 * using the tenant's ALREADY STORED BYOK keys. NEVER writes or overwrites BYOK keys.
 * NEVER logs or writes cookies, passwords, or CSRF tokens to stdout or evidence JSON.
 *
 * Usage:
 *   # Zero-spend preflight (verifies /api/version SHA + login + API readiness):
 *   SOPHIA_LIVE_PREFLIGHT_ONLY=1 \
 *   SOPHIA_LIVE_BASE_URL=https://sophia-ai-factory.minhlong-rice.workers.dev \
 *   SOPHIA_LIVE_EMAIL=... SOPHIA_LIVE_PASSWORD=... \
 *   node scripts/verify-suntzu-flow-live.mjs
 *
 *   # Session-cookie auth (for OTP/OAuth/MFA accounts):
 *   SOPHIA_LIVE_PREFLIGHT_ONLY=1 \
 *   SOPHIA_LIVE_SESSION_COOKIE='...' \
 *   SOPHIA_LIVE_WORKSPACE_ID=... \
 *   node scripts/verify-suntzu-flow-live.mjs
 *
 *   # Full real-provider run (spends creator BYOK render credits & publishes):
 *   SOPHIA_LIVE_CONFIRM=run-real-provider-flow \
 *   SOPHIA_LIVE_TEST_TENANT=1 \
 *   SOPHIA_LIVE_AFFILIATE_CODE=YOUR_OWN_CODE \
 *   SOPHIA_LIVE_EVIDENCE_PATH=/tmp/suntzu-live-evidence.json \
 *   node scripts/verify-suntzu-flow-live.mjs
 */

import fs, { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const CSRF_COOKIE_NAME = 'csrf-token'
export const CSRF_HEADER_NAME = 'x-csrf-token'

export const PROBE_BOT_USER_AGENT =
  'Mozilla/5.0 (compatible; SophiaLiveProbe/1.0; HeadlessChrome)'
export const REAL_BROWSER_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/126.0'

/**
 * Merge existing `Cookie` header pairs with one or more `Set-Cookie` headers
 * into a deduplicated `Map<name, value>` cookie jar serialized as `name=value; ...`.
 */
export function mergeCookies(existingHeader, setCookieHeaders) {
  const jar = new Map()

  if (typeof existingHeader === 'string' && existingHeader.trim().length > 0) {
    for (const part of existingHeader.split(';')) {
      const trimmed = part.trim()
      if (!trimmed) continue
      const eqIdx = trimmed.indexOf('=')
      if (eqIdx <= 0) continue
      const name = trimmed.slice(0, eqIdx).trim()
      const value = trimmed.slice(eqIdx + 1).trim()
      if (name) {
        jar.set(name, value)
      }
    }
  }

  const incoming = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : typeof setCookieHeaders === 'string' && setCookieHeaders.trim().length > 0
      ? [setCookieHeaders]
      : []

  for (const raw of incoming) {
    if (typeof raw !== 'string') continue
    const pair = raw.split(';')[0]?.trim()
    if (!pair) continue
    const eqIdx = pair.indexOf('=')
    if (eqIdx <= 0) continue
    const name = pair.slice(0, eqIdx).trim()
    const value = pair.slice(eqIdx + 1).trim()
    if (!name) continue
    if (value === '') {
      jar.delete(name)
    } else {
      jar.set(name, value)
    }
  }

  return [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ')
}

/**
 * Safely extract a single cookie value by exact name from a `Cookie` header string.
 */
export function extractCookieValue(cookieHeader, name) {
  if (typeof cookieHeader !== 'string' || typeof name !== 'string' || !name) {
    return null
  }
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx <= 0) continue
    const cookieName = trimmed.slice(0, eqIdx).trim()
    if (cookieName === name) {
      const value = trimmed.slice(eqIdx + 1).trim()
      return value.length > 0 ? value : null
    }
  }
  return null
}

/**
 * Return a crawler/probe User-Agent by default so `/api/track/{id}` returns 302
 * without polluting `tracking_clicks`, or a standard browser UA when `recordRealClick` is true.
 */
export function buildTrackProbeUserAgent(recordRealClick) {
  return recordRealClick ? REAL_BROWSER_USER_AGENT : PROBE_BOT_USER_AGENT
}

/**
 * Build authenticated JSON mutation headers with double-submit CSRF header.
 */
export function buildMutationHeaders({ baseUrl, cookieHeader, csrfToken }) {
  if (!csrfToken || typeof csrfToken !== 'string' || !csrfToken.trim()) {
    throw new Error(`Missing required ${CSRF_COOKIE_NAME} token for CSRF-protected mutation.`)
  }
  return {
    'Content-Type': 'application/json',
    Cookie: cookieHeader,
    Origin: baseUrl,
    [CSRF_HEADER_NAME]: csrfToken.trim(),
  }
}

export function getSetCookieHeaders(response) {
  if (!response?.headers) return []
  if (typeof response.headers.getSetCookie === 'function') {
    return response.headers.getSetCookie()
  }
  const single = response.headers.get('set-cookie')
  return single ? [single] : []
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchJsonSafe(url, headers) {
  try {
    const res = await fetch(url, { headers })
    const json = await res.json().catch(() => null)
    return { ok: res.ok, status: res.status, json }
  } catch {
    return { ok: false, status: 0, json: null }
  }
}

function extractList(payload, keys) {
  if (Array.isArray(payload)) return payload
  if (!payload || typeof payload !== 'object') return []
  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key]
  }
  if (payload.data && typeof payload.data === 'object') {
    if (Array.isArray(payload.data)) return payload.data
    for (const key of keys) {
      if (Array.isArray(payload.data[key])) return payload.data[key]
    }
  }
  return []
}

const TERMINAL_PUBLISH_STATUSES = new Set(['live', 'live_private', 'published', 'failed'])
const TERMINAL_CAMPAIGN_FAILURE_STATUSES = new Set(['failed', 'video_timeout', 'paused_auto'])
const TERMINAL_APPROVAL_FAILURE_STATUSES = new Set(['rejected', 'failed', 'expired'])
const TERMINAL_RUN_FAILURE_STATES = new Set(['failed', 'blocked'])

function parseTimestampMs(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw < 1e12 ? raw * 1000 : raw
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(raw)
      ? `${raw.replace(' ', 'T')}Z`
      : raw
    const parsed = Date.parse(normalized)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

/**
 * Evaluates Step 7 pipeline polling output so failures and timeouts always fail
 * the script rather than exiting 0 with `ok: true`.
 */
export function evaluatePipelineOutcome(pipeline) {
  if (!pipeline || pipeline.skipped) {
    return { ok: true, reason: null }
  }
  if (pipeline.timedOut) {
    return {
      ok: false,
      reason: `Pipeline polling timed out after ${pipeline.elapsedMs}ms (${pipeline.polls} polls, approval=${pipeline.approvalStatus ?? 'unknown'}, campaign=${pipeline.campaignStatus ?? 'unknown'}, publish=${pipeline.publishJobStatus ?? 'unknown'}).`,
    }
  }
  const approvalStatus =
    typeof pipeline.approvalStatus === 'string' ? pipeline.approvalStatus.toLowerCase() : null
  if (approvalStatus && TERMINAL_APPROVAL_FAILURE_STATUSES.has(approvalStatus)) {
    return {
      ok: false,
      reason: `Campaign approval reached terminal failure status "${pipeline.approvalStatus}".`,
    }
  }
  const campaignStatus =
    typeof pipeline.campaignStatus === 'string' ? pipeline.campaignStatus.toLowerCase() : null
  if (campaignStatus && TERMINAL_CAMPAIGN_FAILURE_STATUSES.has(campaignStatus)) {
    return {
      ok: false,
      reason: `Campaign reached terminal failure status "${pipeline.campaignStatus}".`,
    }
  }
  const runState =
    typeof pipeline.executionRunState === 'string' ? pipeline.executionRunState.toLowerCase() : null
  if (runState && TERMINAL_RUN_FAILURE_STATES.has(runState)) {
    return {
      ok: false,
      reason: `Execution run "${pipeline.executionRunId ?? 'unknown'}" reached terminal ${pipeline.executionRunState} state${pipeline.executionFailureReason ? ` (${pipeline.executionFailureReason})` : ''}.`,
    }
  }
  const publishStatus =
    typeof pipeline.publishJobStatus === 'string' ? pipeline.publishJobStatus.toLowerCase() : null
  if (publishStatus === 'failed') {
    return {
      ok: false,
      reason: `Publishing job "${pipeline.publishJobId ?? 'unknown'}" failed.`,
    }
  }
  return { ok: true, reason: null }
}

async function pollPipelineMilestones({
  baseUrl,
  cookieJar,
  workspaceId,
  approvalId,
  planId,
  productName,
  dispatchStartedAtMs,
  timeoutMs,
  intervalMs,
}) {
  const startedAtMs = Date.now()
  const minCampaignCreatedMs =
    typeof dispatchStartedAtMs === 'number' && Number.isFinite(dispatchStartedAtMs)
      ? dispatchStartedAtMs - 5000
      : startedAtMs - 5000
  let polls = 0
  let approvalStatus = null
  let approvalExecuted = false
  let campaignId = null
  let campaignStatus = null
  let videoCompleted = false
  let renderedVideoUrl = null
  let executionRunId = null
  let executionRunState = null
  let executionFailureReason = null
  let publishJobId = null
  let publishJobStatus = null
  let roiRecordPresent = false
  let roiEndpoint = null

  const headers = { Cookie: cookieJar }

  while (true) {
    polls += 1

    // 0. Advance Cloudflare-Native D1 durable workflows for this workspace (best-effort)
    await fetch(`${baseUrl}/api/campaign-approvals/tick`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId }),
    }).catch(() => undefined)

    // 1. Poll approval execution state
    const approvalsRes = await fetchJsonSafe(
      `${baseUrl}/api/campaign-approvals?workspaceId=${encodeURIComponent(workspaceId)}&limit=20`,
      headers
    )
    if (approvalsRes.ok && approvalsRes.json) {
      const approvals = extractList(approvalsRes.json, ['approvals', 'items', 'results'])
      const matchedApproval = approvals.find(
        (item) => item && (item.id === approvalId || item.approvalId === approvalId)
      )
      if (matchedApproval) {
        approvalStatus = matchedApproval.status ?? approvalStatus
        approvalExecuted = Boolean(
          matchedApproval.executed_at ||
            matchedApproval.executedAt ||
            matchedApproval.status === 'executed' ||
            matchedApproval.status === 'approved'
        )
        campaignId =
          matchedApproval.campaign_id ?? matchedApproval.campaignId ?? campaignId
        if (matchedApproval.latestRun && typeof matchedApproval.latestRun === 'object') {
          executionRunId = matchedApproval.latestRun.runId ?? matchedApproval.latestRun.id ?? executionRunId
          executionRunState = matchedApproval.latestRun.state ?? executionRunState
          executionFailureReason =
            matchedApproval.latestRun.failureReason ?? executionFailureReason
        }
        const artifactUrl =
          typeof matchedApproval.artifact?.videoUrl === 'string'
            ? matchedApproval.artifact.videoUrl.trim()
            : ''
        if (executionRunState === 'rendered' && artifactUrl.startsWith('https://')) {
          videoCompleted = true
          renderedVideoUrl = artifactUrl
        }
      }
    }

    // 2. Poll campaigns for render / video completion (never latch onto stale campaigns from earlier runs)
    const campaignsRes = await fetchJsonSafe(`${baseUrl}/api/campaigns`, headers)
    if (campaignsRes.ok && campaignsRes.json) {
      const campaigns = extractList(campaignsRes.json, ['campaigns', 'items', 'results'])
      const matchedCampaign =
        campaigns.find(
          (c) =>
            c &&
            ((campaignId && c.id === campaignId) ||
              (planId && (c.plan_id === planId || c.planId === planId)))
        ) ??
        campaigns.find((c) => {
          if (!c || typeof c.title !== 'string' || !productName) return false
          if (!c.title.toLowerCase().includes(productName.toLowerCase())) return false
          const createdMs = parseTimestampMs(c.created_at ?? c.createdAt)
          return createdMs !== null && createdMs >= minCampaignCreatedMs
        })
      if (matchedCampaign) {
        campaignId = matchedCampaign.id ?? campaignId
        campaignStatus = matchedCampaign.status ?? campaignStatus
        videoCompleted = Boolean(
          matchedCampaign.video_url ||
            matchedCampaign.videoUrl ||
            campaignStatus === 'completed'
        )
      }
    }

    // 3. Poll publish queue for live / live_private / failed status
    const queueRes = await fetchJsonSafe(`${baseUrl}/api/publish/queue`, headers)
    if (queueRes.ok && queueRes.json) {
      const jobs = extractList(queueRes.json, ['jobs', 'items', 'queue'])
      const matchedJob =
        jobs.find(
          (j) =>
            j &&
            campaignId &&
            (j.campaign_id === campaignId || j.campaignId === campaignId)
        ) ?? null
      if (matchedJob) {
        publishJobId = matchedJob.id ?? publishJobId
        publishJobStatus = matchedJob.status ?? publishJobStatus
      }
    }

    // 4. Poll ROI record presence (try /api/analytics/roi then /api/roi)
    const analyticsRoiRes = await fetchJsonSafe(
      `${baseUrl}/api/analytics/roi?workspaceId=${encodeURIComponent(workspaceId)}`,
      headers
    )
    if (analyticsRoiRes.ok && analyticsRoiRes.json) {
      roiEndpoint = '/api/analytics/roi'
      const records = extractList(analyticsRoiRes.json, ['records', 'campaigns', 'items', 'rows'])
      roiRecordPresent =
        records.length > 0 ||
        Boolean(analyticsRoiRes.json.summary || analyticsRoiRes.json.metrics || analyticsRoiRes.json.data)
    } else {
      const roiRes = await fetchJsonSafe(
        `${baseUrl}/api/roi?workspaceId=${encodeURIComponent(workspaceId)}`,
        headers
      )
      if (roiRes.ok && roiRes.json) {
        roiEndpoint = '/api/roi'
        const records = extractList(roiRes.json, ['records', 'campaigns', 'items', 'rows'])
        roiRecordPresent =
          records.length > 0 || Boolean(roiRes.json.summary || roiRes.json.metrics || roiRes.json.data)
      }
    }

    const reachedTerminalPublish =
      typeof publishJobStatus === 'string' &&
      TERMINAL_PUBLISH_STATUSES.has(publishJobStatus.toLowerCase())
    const reachedTerminalRendered =
      executionRunState === 'rendered' &&
      typeof renderedVideoUrl === 'string' &&
      renderedVideoUrl.startsWith('https://')
    const reachedTerminalRunFailure =
      typeof executionRunState === 'string' &&
      TERMINAL_RUN_FAILURE_STATES.has(executionRunState.toLowerCase())
    const reachedTerminalCampaignFailure =
      typeof campaignStatus === 'string' &&
      TERMINAL_CAMPAIGN_FAILURE_STATUSES.has(campaignStatus.toLowerCase())
    const reachedTerminalApprovalFailure =
      typeof approvalStatus === 'string' &&
      TERMINAL_APPROVAL_FAILURE_STATUSES.has(approvalStatus.toLowerCase())

    const elapsedMs = Date.now() - startedAtMs
    if (
      reachedTerminalPublish ||
      reachedTerminalRendered ||
      reachedTerminalRunFailure ||
      reachedTerminalCampaignFailure ||
      reachedTerminalApprovalFailure ||
      elapsedMs >= timeoutMs
    ) {
      return {
        skipped: false,
        polls,
        timedOut:
          !reachedTerminalPublish &&
          !reachedTerminalRendered &&
          !reachedTerminalRunFailure &&
          !reachedTerminalCampaignFailure &&
          !reachedTerminalApprovalFailure &&
          elapsedMs >= timeoutMs,
        elapsedMs,
        approvalStatus,
        approvalExecuted,
        campaignId,
        campaignStatus,
        videoCompleted,
        renderedVideoUrl,
        executionRunId,
        executionRunState,
        executionFailureReason,
        publishJobId,
        publishJobStatus,
        roiRecordPresent,
        roiEndpoint,
      }
    }

    await sleep(Math.min(intervalMs, Math.max(100, timeoutMs - elapsedMs)))
  }
}

function fail(message, evidence, evidencePath) {
  if (evidencePath && evidence) {
    writeFileSync(evidencePath, `${JSON.stringify({ ...evidence, ok: false, error: message }, null, 2)}\n`)
  }
  console.error(`[verify-suntzu-flow-live] FAIL: ${message}`)
  process.exit(1)
}

export async function run() {
  const BASE_URL = (
    process.env.SOPHIA_LIVE_BASE_URL ||
    'https://sophia-ai-factory.minhlong-rice.workers.dev'
  ).replace(/\/+$/, '')
  const EXPECTED_SHA = (process.env.SOPHIA_LIVE_EXPECTED_SHA || '').trim()
  const SESSION_COOKIE = (process.env.SOPHIA_LIVE_SESSION_COOKIE || '').trim()
  const EMAIL = (process.env.SOPHIA_LIVE_EMAIL || '').trim()
  const PASSWORD = process.env.SOPHIA_LIVE_PASSWORD || ''
  const PREFLIGHT_ONLY = process.env.SOPHIA_LIVE_PREFLIGHT_ONLY === '1'
  const CONFIRM_REAL = process.env.SOPHIA_LIVE_CONFIRM === 'run-real-provider-flow'
  const TEST_TENANT = process.env.SOPHIA_LIVE_TEST_TENANT === '1'
  const ALLOW_PRODUCTION = process.env.SOPHIA_LIVE_ALLOW_PRODUCTION === '1'
  const EVIDENCE_PATH = (process.env.SOPHIA_LIVE_EVIDENCE_PATH || '').trim()

  const AFFILIATE_CODE = (process.env.SOPHIA_LIVE_AFFILIATE_CODE || '').trim()
  const PRIVACY_STATUS = (process.env.SOPHIA_LIVE_PRIVACY_STATUS || 'public').trim()
  const PRODUCT_NAME = process.env.SOPHIA_LIVE_PRODUCT_NAME || 'Linear App'
  const PRODUCT_URL = process.env.SOPHIA_LIVE_PRODUCT_URL || 'https://linear.app'
  const COMMISSION_TERMS =
    process.env.SOPHIA_LIVE_COMMISSION_TERMS || '30% Recurring MRR for 12 months (PartnerStack)'
  const ESTIMATED_COMMISSION_USD = Number(process.env.SOPHIA_LIVE_ESTIMATED_COMMISSION_USD || '30')
  const MAX_RENDER_COST_CENTS = Number(process.env.SOPHIA_LIVE_MAX_RENDER_COST_CENTS || '250')
  const BROLL_MODE = (process.env.SOPHIA_LIVE_BROLL_MODE || 'standard_4beat').trim()

  const SKIP_TRACK_PROBE = process.env.SOPHIA_LIVE_SKIP_TRACK_PROBE === '1'
  const RECORD_REAL_CLICK = process.env.SOPHIA_LIVE_RECORD_CLICK === '1'
  const WAIT_PIPELINE = process.env.SOPHIA_LIVE_WAIT_PIPELINE !== '0'
  const POLL_TIMEOUT_MS = Number(process.env.SOPHIA_LIVE_POLL_TIMEOUT_MS || '600000')
  const POLL_INTERVAL_MS = Number(process.env.SOPHIA_LIVE_POLL_INTERVAL_MS || '10000')

  const evidence = {
    startedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    mode: PREFLIGHT_ONLY ? 'preflight_only' : 'real_provider_flow',
    byokKeysMutated: false,
    steps: {},
  }

  if (!Number.isFinite(POLL_TIMEOUT_MS) || POLL_TIMEOUT_MS <= 0) {
    fail('SOPHIA_LIVE_POLL_TIMEOUT_MS must be a positive finite number.', evidence, EVIDENCE_PATH)
  }
  if (!Number.isFinite(POLL_INTERVAL_MS) || POLL_INTERVAL_MS <= 0) {
    fail('SOPHIA_LIVE_POLL_INTERVAL_MS must be a positive finite number.', evidence, EVIDENCE_PATH)
  }

  if (SESSION_COOKIE) {
    if (!(process.env.SOPHIA_LIVE_WORKSPACE_ID || '').trim()) {
      fail(
        'SOPHIA_LIVE_WORKSPACE_ID is required when authenticating with SOPHIA_LIVE_SESSION_COOKIE.',
        evidence,
        EVIDENCE_PATH
      )
    }
  } else if (!EMAIL || !PASSWORD) {
    fail(
      'Set either SOPHIA_LIVE_SESSION_COOKIE (+ SOPHIA_LIVE_WORKSPACE_ID) or SOPHIA_LIVE_EMAIL and SOPHIA_LIVE_PASSWORD.',
      evidence,
      EVIDENCE_PATH
    )
  }

  if (!PREFLIGHT_ONLY) {
    if (!CONFIRM_REAL) {
      fail(
        'Real run requires SOPHIA_LIVE_CONFIRM=run-real-provider-flow (or set SOPHIA_LIVE_PREFLIGHT_ONLY=1).',
        evidence,
        EVIDENCE_PATH
      )
    }
    if (!TEST_TENANT && !ALLOW_PRODUCTION) {
      fail(
        'Set SOPHIA_LIVE_TEST_TENANT=1 (recommended) or SOPHIA_LIVE_ALLOW_PRODUCTION=1 to acknowledge production spend.',
        evidence,
        EVIDENCE_PATH
      )
    }
    if (!AFFILIATE_CODE) {
      fail(
        'SOPHIA_LIVE_AFFILIATE_CODE is required for creator-direct attribution (no demo placeholders).',
        evidence,
        EVIDENCE_PATH
      )
    }
  }

  // Step 1: Verify deployed /api/version SHA (cache-busted)
  const versionRes = await fetch(`${BASE_URL}/api/version?nc=${Date.now()}`)
  if (!versionRes.ok) {
    fail(`/api/version returned HTTP ${versionRes.status}`, evidence, EVIDENCE_PATH)
  }
  const versionJson = await versionRes.json()
  evidence.steps.version = {
    status: versionRes.status,
    shortSha: versionJson.shortSha ?? null,
    deployedAt: versionJson.deployedAt ?? null,
  }
  if (EXPECTED_SHA && versionJson.shortSha !== EXPECTED_SHA) {
    fail(
      `Deployed shortSha (${versionJson.shortSha}) != expected (${EXPECTED_SHA})`,
      evidence,
      EVIDENCE_PATH
    )
  }

  // Step 2: Establish authenticated cookie jar (never logs credentials, cookies, or tokens)
  let cookieJar = ''
  let workspaceId = (process.env.SOPHIA_LIVE_WORKSPACE_ID || '').trim()

  if (SESSION_COOKIE) {
    cookieJar = mergeCookies(SESSION_COOKIE, [])
    evidence.steps.auth = { ok: true, mode: 'session_cookie' }
  } else {
    const signInRes = await fetch(`${BASE_URL}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: BASE_URL },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    })
    if (!signInRes.ok) {
      fail(`Sign-in failed with HTTP ${signInRes.status}`, evidence, EVIDENCE_PATH)
    }
    cookieJar = mergeCookies('', getSetCookieHeaders(signInRes))
    if (!cookieJar) {
      fail('Sign-in succeeded but returned no session cookie.', evidence, EVIDENCE_PATH)
    }
    const signInJson = await signInRes.json().catch(() => ({}))
    workspaceId = (workspaceId || signInJson?.user?.id || '').trim()
    if (!workspaceId) {
      fail(
        'Could not resolve workspaceId from sign-in response; set SOPHIA_LIVE_WORKSPACE_ID.',
        evidence,
        EVIDENCE_PATH
      )
    }
    evidence.steps.auth = { ok: true, mode: 'email_password', status: signInRes.status }
  }

  // Step 3: Read-only readiness check on approvals endpoint + harvest csrf-token cookie
  const approvalsRes = await fetch(
    `${BASE_URL}/api/campaign-approvals?workspaceId=${encodeURIComponent(workspaceId)}&limit=1`,
    {
      headers: { Cookie: cookieJar },
    }
  )
  if (!approvalsRes.ok) {
    fail(`GET /api/campaign-approvals failed with HTTP ${approvalsRes.status}`, evidence, EVIDENCE_PATH)
  }
  cookieJar = mergeCookies(cookieJar, getSetCookieHeaders(approvalsRes))

  if (!extractCookieValue(cookieJar, CSRF_COOKIE_NAME)) {
    const healthRes = await fetch(`${BASE_URL}/api/health?nc=${Date.now()}`, {
      headers: { Cookie: cookieJar },
    })
    cookieJar = mergeCookies(cookieJar, getSetCookieHeaders(healthRes))
  }

  const csrfToken = extractCookieValue(cookieJar, CSRF_COOKIE_NAME)
  evidence.steps.approvalsReadiness = {
    ok: true,
    status: approvalsRes.status,
    hasCsrfCookie: Boolean(csrfToken),
  }

  if (PREFLIGHT_ONLY) {
    evidence.completedAt = new Date().toISOString()
    evidence.ok = true
    if (EVIDENCE_PATH) {
      writeFileSync(EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`)
    }
    console.log(JSON.stringify(evidence, null, 2))
    return
  }

  if (!csrfToken) {
    fail(
      `Missing "${CSRF_COOKIE_NAME}" cookie after authenticated GET requests; cannot perform CSRF-protected mutations.`,
      evidence,
      EVIDENCE_PATH
    )
  }

  const mutationHeaders = buildMutationHeaders({
    baseUrl: BASE_URL,
    cookieHeader: cookieJar,
    csrfToken,
  })

  // Step 4: Dispatch Sun Tzu campaign via authenticated REST API (uses stored BYOK keys only)
  const dispatchStartedAtMs = Date.now()
  const dispatchRes = await fetch(`${BASE_URL}/api/niche-campaigns/dispatch`, {
    method: 'POST',
    headers: mutationHeaders,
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
      brollMode: BROLL_MODE,
      locale: 'en',
    }),
  })
  const dispatchJson = await dispatchRes.json().catch(() => ({}))
  if (!dispatchRes.ok || !dispatchJson.success || !dispatchJson.data?.approvalId) {
    fail(
      `POST /api/niche-campaigns/dispatch failed (HTTP ${dispatchRes.status}): ${dispatchJson.error ?? dispatchJson.code ?? 'unknown'}`,
      evidence,
      EVIDENCE_PATH
    )
  }
  const { planId, approvalId, trackingLinkId, trackedUrl } = dispatchJson.data
  evidence.steps.dispatch = {
    status: dispatchRes.status,
    planId,
    approvalId,
    trackingLinkId: trackingLinkId ?? null,
    trackedUrl,
  }

  // Step 5: Approve campaign via CEO Approval API (PATCH triggers continuation -> Miếu Toán -> Render)
  const approveRes = await fetch(
    `${BASE_URL}/api/campaign-approvals/${encodeURIComponent(approvalId)}`,
    {
      method: 'PATCH',
      headers: mutationHeaders,
      body: JSON.stringify({ action: 'approve' }),
    }
  )
  const approveJson = await approveRes.json().catch(() => ({}))
  evidence.steps.approval = {
    status: approveRes.status,
    continuation: approveJson.continuation ?? null,
    continuationCode: approveJson.continuationCode ?? null,
  }
  if (approveRes.status !== 200 || approveJson.continuation !== 'sent') {
    fail(
      `PATCH /api/campaign-approvals/${approvalId} failed to send continuation (HTTP ${approveRes.status}, continuation=${approveJson.continuation ?? 'unknown'}, code=${approveJson.continuationCode ?? approveJson.error ?? 'unknown'})`,
      evidence,
      EVIDENCE_PATH
    )
  }

  // Step 6: Verify first-party `/api/track/{id}` redirect preserves sub_id without polluting metrics by default
  if (SKIP_TRACK_PROBE) {
    evidence.steps.trackingRedirect = {
      skipped: true,
      pollutedClickMetric: false,
    }
  } else if (trackingLinkId) {
    const trackRes = await fetch(`${BASE_URL}/api/track/${encodeURIComponent(trackingLinkId)}`, {
      redirect: 'manual',
      headers: {
        'User-Agent': buildTrackProbeUserAgent(RECORD_REAL_CLICK),
      },
    })
    const location = trackRes.headers.get('location') || ''
    if (trackRes.status !== 302 || !location.includes(trackingLinkId)) {
      fail(
        `GET /api/track/${trackingLinkId} expected 302 with sub_id=${trackingLinkId}, got ${trackRes.status} (${location})`,
        evidence,
        EVIDENCE_PATH
      )
    }
    evidence.steps.trackingRedirect = {
      status: trackRes.status,
      locationHost: new URL(location).host,
      hasSubId: location.includes(trackingLinkId),
      pollutedClickMetric: Boolean(RECORD_REAL_CLICK),
    }
  }

  // Step 7: Poll full pipeline milestones (unless explicitly skipped with SOPHIA_LIVE_WAIT_PIPELINE=0)
  if (!WAIT_PIPELINE) {
    evidence.steps.pipeline = { skipped: true }
  } else {
    evidence.steps.pipeline = await pollPipelineMilestones({
      baseUrl: BASE_URL,
      cookieJar,
      workspaceId,
      approvalId,
      planId,
      productName: PRODUCT_NAME,
      dispatchStartedAtMs,
      timeoutMs: POLL_TIMEOUT_MS,
      intervalMs: POLL_INTERVAL_MS,
    })
    const outcome = evaluatePipelineOutcome(evidence.steps.pipeline)
    if (!outcome.ok) {
      fail(outcome.reason, evidence, EVIDENCE_PATH)
    }
  }

  evidence.completedAt = new Date().toISOString()
  evidence.ok = true
  if (EVIDENCE_PATH) {
    writeFileSync(EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`)
  }
  console.log(JSON.stringify(evidence, null, 2))
}

function isMainModule() {
  if (!process.argv[1]) return false
  try {
    return (
      fs.realpathSync(fileURLToPath(import.meta.url)) ===
      fs.realpathSync(path.resolve(process.argv[1]))
    )
  } catch {
    return fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
  }
}

if (isMainModule()) {
  run().catch((err) => {
    const evidencePath = (process.env.SOPHIA_LIVE_EVIDENCE_PATH || '').trim()
    fail(err instanceof Error ? err.message : String(err), null, evidencePath)
  })
}
