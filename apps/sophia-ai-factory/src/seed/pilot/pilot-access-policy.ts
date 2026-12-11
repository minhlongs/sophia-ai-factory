/**
 * Invite-only access, kill-switch, financing mode, and cost-containment policy
 * for the First Real Customer Pilot.
 *
 * Pure foundational helpers (seed layer — zero external or DB dependencies).
 * Fail-closed when `PILOT_INVITE_ONLY=true` and allowlist or cost controls are absent.
 *
 * @module seed/pilot/pilot-access-policy
 */

import { PILOT_TECHNICAL_ORIGIN } from '@/seed/domain';

export const PILOT_POLICY_VERSION = '2026-11-pilot-v2';

export const PILOT_EVENT_NAMES = [
  'INVITE_ACCEPTED',
  'FIRST_LOGIN',
  'BYOK_KEY_SAVED',
  'BYOK_KEY_CLEARED',
  'HEYGEN_BYOK_SAVED',
  'HEYGEN_BYOK_CLEARED',
  'OFFER_CREATED',
  'OFFER_ARCHIVED',
  'CAMPAIGN_GENERATED',
  'CAMPAIGN_EDITED',
  'CAMPAIGN_APPROVED',
  'CAMPAIGN_EXPORTED',
  'PERFORMANCE_RECORDED',
  'BRIEF_SUBMITTED',
  'GENERATION_REQUESTED',
  'GENERATION_SUCCEEDED',
  'GENERATION_FAILED',
  'SCRIPT_REVIEWED',
  'SCRIPT_EDITED',
  'SCRIPT_EXPORTED',
  'AFFILIATE_SHORTLINK_CREATED',
  'MP4_EXPORT_REQUESTED',
  'MP4_EXPORTED',
  'MP4_EXPORT_FAILED',
  'MANUAL_PUBLISH_RECORDED',
  'CUSTOMER_FEEDBACK_SUBMITTED',
  'SUPPORT_REQUEST_SUBMITTED',
  'DATA_DELETION_REQUESTED',
] as const;

export type PilotEventName = (typeof PILOT_EVENT_NAMES)[number];

export type PilotFundingMode = 'customer_byok' | 'founder_sponsored' | 'none';

export type PilotFinancingMode = 'FOUNDER_SPONSORED' | 'CUSTOMER_BYOK' | 'DISABLED';

export type PilotSupportRequestType = 'support' | 'data_deletion';
export type PilotSupportRequestStatus = 'open' | 'acknowledged' | 'completed';

export interface PilotSupportRequestSummary {
  readonly id: string;
  readonly requestType: PilotSupportRequestType;
  readonly subject: string;
  readonly status: PilotSupportRequestStatus;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
  readonly resolvedAtIso: string | null;
}

export interface PilotAffiliateLinkSummary {
  readonly id: string;
  readonly artifactId: string | null;
  readonly shortCode: string;
  readonly shortUrl: string;
  readonly destinationUrl: string;
  readonly ctaText: string;
  readonly networkHint: string;
  readonly subId: string;
  readonly disclosureTag: string;
  readonly verifiedClicks: number;
  readonly createdAtIso: string;
}

export interface PilotMp4ExportSummary {
  readonly id: string;
  readonly artifactId: string;
  readonly renderMode: 'browser_h264_mp4' | 'heygen_byok_mp4';
  readonly heygenJobId: string | null;
  readonly status: 'processing' | 'completed' | 'failed';
  readonly sha256Hex: string | null;
  readonly byteSize: number | null;
  readonly durationSec: number | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly codec: string;
  readonly containerBrand: string;
  readonly ctaText: string;
  readonly shortCode: string;
  readonly referralUrl: string;
  readonly providerVideoUrl: string | null;
  readonly errorCode: string | null;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export interface PilotManualPublishSummary {
  readonly id: string;
  readonly artifactId: string | null;
  readonly mp4ExportId: string | null;
  readonly linkId: string | null;
  readonly platform: 'tiktok' | 'youtube_shorts' | 'instagram_reels' | 'facebook_reels' | 'other';
  readonly publishedPostUrl: string;
  readonly reportedViews: number | null;
  readonly reportedConversions: number | null;
  readonly reportedCommissionAmount: number | null;
  readonly reportedCommissionCurrency: string | null;
  readonly evidenceNote: string | null;
  readonly provenance: 'CUSTOMER_SELF_REPORTED';
  readonly createdAtIso: string;
}

export interface PilotQuotaSnapshot {
  readonly usedGenerations: number;
  readonly maxGenerations: number;
  readonly remainingGenerations: number;
  readonly lastGenerationAtIso: string | null;
  readonly estimatedSpendUsd?: number;
  readonly maxEstimatedSpendUsd?: number;
}

export type PilotFeedbackStatus = 'received' | 'in_progress' | 'resolved';

export interface PilotFeedbackSummary {
  readonly id: string;
  readonly rating: number;
  readonly category: string;
  readonly comment: string;
  readonly status: PilotFeedbackStatus;
  readonly operatorReply: string | null;
  readonly createdAtIso: string;
  readonly resolvedAtIso: string | null;
}

export interface PilotStatusSnapshot {
  readonly inviteOnly: boolean;
  readonly liveInferenceEnabled: boolean;
  readonly policyVersion: string;
  readonly consentAccepted: boolean;
  readonly consentAcceptedAtIso: string | null;
  readonly financingMode?: PilotFinancingMode;
  readonly fundingMode: PilotFundingMode;
  readonly modelId?: string;
  readonly byokKeyConfigured?: boolean;
  readonly heygenByokConfigured?: boolean;
  readonly supportRequests?: readonly PilotSupportRequestSummary[];
  readonly feedbackItems?: readonly PilotFeedbackSummary[];
  readonly affiliateLinks?: readonly PilotAffiliateLinkSummary[];
  readonly mp4Exports?: readonly PilotMp4ExportSummary[];
  readonly manualPublishes?: readonly PilotManualPublishSummary[];
  readonly quota: PilotQuotaSnapshot;
}

export interface PilotCostControlConfig {
  readonly maxGenerations: number;
  readonly maxEstimatedSpendMicroUsd: number;
  readonly maxEstimatedSpendUsd: number;
  readonly estimatedCostPerAttemptMicroUsd: number;
  readonly modelId: string;
  readonly maxOutputTokens: number;
  readonly maxRetries: number;
  readonly timeoutMs: number;
  readonly cooldownMs: number;
  readonly inFlightLockMs: number;
}

export type PilotCostControlValidation =
  | { readonly ok: true; readonly config: PilotCostControlConfig }
  | { readonly ok: false; readonly missingOrInvalid: readonly string[] };

export interface PilotEnvSource {
  readonly [key: string]: string | undefined;
  readonly SOPHIA_PILOT_MODE?: string;
  readonly CF_WORKER_NAME?: string;
  readonly PILOT_INVITE_ONLY?: string;
  readonly PILOT_ALLOWED_EMAILS?: string;
  readonly PILOT_LIVE_INFERENCE_ENABLED?: string;
  readonly PILOT_FINANCING_MODE?: string;
  readonly PILOT_MAX_GENERATIONS?: string;
  readonly PILOT_MAX_ESTIMATED_SPEND_USD?: string;
  readonly PILOT_ESTIMATED_COST_PER_ATTEMPT_USD?: string;
  readonly PILOT_MODEL_ID?: string;
  readonly PILOT_MAX_OUTPUT_TOKENS?: string;
  readonly PILOT_MAX_RETRIES?: string;
  readonly PILOT_TIMEOUT_MS?: string;
  readonly PILOT_RATE_LIMIT_COOLDOWN_MS?: string;
  readonly PILOT_OPENROUTER_API_KEY?: string;
  readonly PAYMENTS_ENABLED?: string;
  readonly B2_PUBLISH_ENABLED?: string;
  readonly APP_URL?: string;
  readonly BETTER_AUTH_URL?: string;
}

export const PILOT_DEFAULT_MODEL = 'openai/gpt-4o-mini';
export const PILOT_ALLOWED_MODELS: ReadonlySet<string> = new Set([PILOT_DEFAULT_MODEL]);

const DEFAULT_MAX_GENERATIONS = 20;
const MIN_MAX_GENERATIONS = 1;
const MAX_MAX_GENERATIONS = 100;
const DEFAULT_COOLDOWN_MS = 5_000;
const MAX_COOLDOWN_MS = 300_000;
const DEFAULT_MAX_OUTPUT_TOKENS = 2048;
const MIN_OUTPUT_TOKENS = 256;
const MAX_OUTPUT_TOKENS = 2048;
const DEFAULT_MAX_RETRIES = 1;
const MAX_RETRIES_CEILING = 1;
const DEFAULT_TIMEOUT_MS = 45_000;
const MIN_TIMEOUT_MS = 5_000;
const MAX_TIMEOUT_MS = 45_000;
const MAX_SPEND_USD_CEILING = 50;
// Conservative worst-case per-attempt estimate ($0.02) covering prompt + 2048 output tokens + 1 retry on gpt-4o-mini.
const DEFAULT_ESTIMATED_COST_PER_ATTEMPT_MICROUSD = 20_000;
const DEFAULT_IN_FLIGHT_LOCK_MS = 60_000;
const MICROUSD_PER_USD = 1_000_000;

export function normalizePilotEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

export const AUTHORIZED_PILOT_WORKER_NAME = 'sophia-ai-factory-pilot' as const;

/**
 * Canonical fail-closed server-side runtime gate for Pilot features.
 *
 * Contract (positive runtime identity):
 * 1. Returns `true` ONLY when BOTH:
 *    - `env.SOPHIA_PILOT_MODE === 'true'` (exact literal string; no trim/lowercase), AND
 *    - `env.CF_WORKER_NAME === AUTHORIZED_PILOT_WORKER_NAME` (`'sophia-ai-factory-pilot'`, exact literal string).
 * 2. Denies undefined, empty, unknown, malformed (whitespace/case), conflicting,
 *    and Production (`'sophia-ai-factory'`) worker identities unconditionally.
 */
export function isPilotRuntimeEnabled(env: PilotEnvSource = process.env): boolean {
  return (
    env.SOPHIA_PILOT_MODE === 'true' &&
    env.CF_WORKER_NAME === AUTHORIZED_PILOT_WORKER_NAME
  );
}

export function isPilotInviteOnlyEnabled(env: PilotEnvSource = process.env): boolean {
  return (env.PILOT_INVITE_ONLY ?? '').trim().toLowerCase() === 'true';
}

export function parsePilotAllowedEmails(env: PilotEnvSource = process.env): ReadonlySet<string> {
  const raw = env.PILOT_ALLOWED_EMAILS ?? '';
  const emails = raw
    .split(/[,;\n]+/)
    .map((entry) => normalizePilotEmail(entry))
    .filter((entry) => entry.length > 3 && entry.includes('@'));
  return new Set(emails);
}

export function isEmailAllowedForPilot(
  email: string | null | undefined,
  env: PilotEnvSource = process.env,
): boolean {
  if (!isPilotInviteOnlyEnabled(env)) {
    return true;
  }
  const normalized = normalizePilotEmail(email);
  if (!normalized) {
    return false;
  }
  const allowed = parsePilotAllowedEmails(env);
  if (allowed.size === 0) {
    return false;
  }
  return allowed.has(normalized);
}

export function isPilotLiveInferenceEnabled(env: PilotEnvSource = process.env): boolean {
  return (env.PILOT_LIVE_INFERENCE_ENABLED ?? '').trim().toLowerCase() === 'true';
}

/**
 * Resolves the single active financing mode for live script generation.
 * Never allows silent fallback from customer BYOK to the Founder-sponsored key.
 */
export function resolvePilotFinancingMode(env: PilotEnvSource = process.env): PilotFinancingMode {
  const raw = (env.PILOT_FINANCING_MODE ?? '').trim().toUpperCase();
  if (!raw) {
    return isPilotInviteOnlyEnabled(env) ? 'FOUNDER_SPONSORED' : 'CUSTOMER_BYOK';
  }
  if (raw === 'FOUNDER_SPONSORED' || raw === 'CUSTOMER_BYOK' || raw === 'DISABLED') {
    return raw;
  }
  return 'DISABLED';
}

const INTERNAL_RD_MAX_GENERATIONS = 1_000_000;
const INTERNAL_RD_MAX_SPEND_USD = 10_000;

function isInternalRdWindow(env: PilotEnvSource): boolean {
  return (env.PILOT_WINDOW_MODE ?? '').trim().toUpperCase() === 'OPEN_INTERNAL_RD';
}

export function resolvePilotMaxGenerations(env: PilotEnvSource = process.env): number {
  const parsed = Number.parseInt((env.PILOT_MAX_GENERATIONS ?? '').trim(), 10);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_MAX_GENERATIONS;
  }
  const ceiling = isInternalRdWindow(env) ? INTERNAL_RD_MAX_GENERATIONS : MAX_MAX_GENERATIONS;
  return Math.min(ceiling, Math.max(MIN_MAX_GENERATIONS, parsed));
}

export function resolvePilotRateLimitCooldownMs(env: PilotEnvSource = process.env): number {
  const parsed = Number.parseInt((env.PILOT_RATE_LIMIT_COOLDOWN_MS ?? '').trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return DEFAULT_COOLDOWN_MS;
  }
  return Math.min(MAX_COOLDOWN_MS, parsed);
}

function parseBoundedIntegerEnv(
  raw: string | undefined,
  fallback: number | null,
  min: number,
  max: number,
  key: string,
  missingOrInvalid: string[],
): number {
  const trimmed = (raw ?? '').trim();
  const value = trimmed ? Number(trimmed) : (fallback ?? Number.NaN);
  if (!Number.isInteger(value) || value < min || value > max) {
    missingOrInvalid.push(key);
  }
  return value;
}

function parsePerAttemptMicroUsd(
  raw: string | undefined,
  missingOrInvalid: string[],
): number {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return DEFAULT_ESTIMATED_COST_PER_ATTEMPT_MICROUSD;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 5) {
    missingOrInvalid.push('PILOT_ESTIMATED_COST_PER_ATTEMPT_USD');
    return DEFAULT_ESTIMATED_COST_PER_ATTEMPT_MICROUSD;
  }
  return Math.max(1, Math.round(parsed * MICROUSD_PER_USD));
}

/**
 * Validates and resolves all required pilot cost-containment bounds.
 * Fails closed whenever `PILOT_MAX_GENERATIONS` or `PILOT_MAX_ESTIMATED_SPEND_USD`
 * is missing/invalid, or when model/token/retry/timeout overrides exceed safe ceilings.
 */
export function resolvePilotCostControls(
  env: PilotEnvSource = process.env,
): PilotCostControlValidation {
  const missingOrInvalid: string[] = [];
  const internalRd = isInternalRdWindow(env);
  const genCeiling = internalRd ? INTERNAL_RD_MAX_GENERATIONS : MAX_MAX_GENERATIONS;
  const spendCeiling = internalRd ? INTERNAL_RD_MAX_SPEND_USD : MAX_SPEND_USD_CEILING;

  const maxGenerations = parseBoundedIntegerEnv(
    env.PILOT_MAX_GENERATIONS,
    null,
    MIN_MAX_GENERATIONS,
    genCeiling,
    'PILOT_MAX_GENERATIONS',
    missingOrInvalid,
  );

  const rawMaxSpend = (env.PILOT_MAX_ESTIMATED_SPEND_USD ?? '').trim();
  const maxEstimatedSpendUsd = Number(rawMaxSpend);
  if (
    !rawMaxSpend ||
    !Number.isFinite(maxEstimatedSpendUsd) ||
    maxEstimatedSpendUsd <= 0 ||
    maxEstimatedSpendUsd > spendCeiling
  ) {
    missingOrInvalid.push('PILOT_MAX_ESTIMATED_SPEND_USD');
  }

  const modelId = (env.PILOT_MODEL_ID ?? '').trim() || PILOT_DEFAULT_MODEL;
  if (!PILOT_ALLOWED_MODELS.has(modelId)) {
    missingOrInvalid.push('PILOT_MODEL_ID');
  }

  const maxOutputTokens = parseBoundedIntegerEnv(
    env.PILOT_MAX_OUTPUT_TOKENS,
    DEFAULT_MAX_OUTPUT_TOKENS,
    MIN_OUTPUT_TOKENS,
    MAX_OUTPUT_TOKENS,
    'PILOT_MAX_OUTPUT_TOKENS',
    missingOrInvalid,
  );
  const maxRetries = parseBoundedIntegerEnv(
    env.PILOT_MAX_RETRIES,
    DEFAULT_MAX_RETRIES,
    0,
    MAX_RETRIES_CEILING,
    'PILOT_MAX_RETRIES',
    missingOrInvalid,
  );
  const timeoutMs = parseBoundedIntegerEnv(
    env.PILOT_TIMEOUT_MS,
    DEFAULT_TIMEOUT_MS,
    MIN_TIMEOUT_MS,
    MAX_TIMEOUT_MS,
    'PILOT_TIMEOUT_MS',
    missingOrInvalid,
  );
  const estimatedCostPerAttemptMicroUsd = parsePerAttemptMicroUsd(
    env.PILOT_ESTIMATED_COST_PER_ATTEMPT_USD,
    missingOrInvalid,
  );

  if (missingOrInvalid.length > 0) {
    return { ok: false, missingOrInvalid };
  }

  return {
    ok: true,
    config: {
      maxGenerations,
      maxEstimatedSpendUsd,
      maxEstimatedSpendMicroUsd: Math.round(maxEstimatedSpendUsd * MICROUSD_PER_USD),
      estimatedCostPerAttemptMicroUsd,
      modelId,
      maxOutputTokens,
      maxRetries,
      timeoutMs,
      cooldownMs: resolvePilotRateLimitCooldownMs(env),
      inFlightLockMs: Math.max(
        DEFAULT_IN_FLIGHT_LOCK_MS,
        (maxRetries + 1) * timeoutMs + maxRetries * 5_000 + 15_000,
      ),
    },
  };
}

/**
 * Server-only OpenRouter key for Founder-sponsored pilot inference.
 * Never return or log this value in HTTP responses, telemetry, or error messages.
 */
export function resolvePilotSponsoredOpenRouterKey(env: PilotEnvSource = process.env): string | null {
  const key = (env.PILOT_OPENROUTER_API_KEY ?? '').trim();
  return key.length >= 10 ? key : null;
}

/**
 * Resolves the pilot-scoped HTTP-Referer header sent to OpenRouter so pilot traffic
 * is never attributed to the production origin.
 */
export function resolvePilotRefererOrigin(env: PilotEnvSource = process.env): string {
  const candidate = (env.APP_URL ?? env.BETTER_AUTH_URL ?? env.WORKER_TECHNICAL_URL ?? '').trim().replace(/\/+$/, '');
  if (candidate && candidate.startsWith('https://') && !candidate.includes('REPLACE_WITH_')) {
    return candidate;
  }
  return PILOT_TECHNICAL_ORIGIN;
}
