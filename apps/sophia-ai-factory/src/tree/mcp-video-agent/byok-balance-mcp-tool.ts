/**
 * Sophia MCP Tool: `sophia_check_byok_balance`
 *
 * Decrypts the authenticated owner's D1-stored BYOK provider keys (`fal-ai`,
 * `openrouter`, `elevenlabs`) strictly in Cloudflare Worker RAM, probes live
 * balance/quota endpoints, masks keys to `****...XXXX`, and never returns or
 * logs plaintext key bytes.
 *
 * Layer: tree (imports seed + tree/byok + local MCP types only)
 * @module tree/mcp-video-agent/byok-balance-mcp-tool
 */

import { z } from 'zod';
import {
  lookupUserApiKey,
  type UserApiKeyLookupResult,
} from '@/tree/byok/user-api-key-store';
import { maskApiKey } from '@/tree/byok/provider-health-checker';
import { validateDeepResearchByokKeyFormat } from '@/tree/byok/deep-research-provider-catalog';
import type { McpToolCallContext, McpToolDescriptor } from './mcp-protocol-types';
import type { ToolExecutionResult } from './mcp-tool-handlers';

export const BYOK_BALANCE_PROVIDERS = [
  'fal-ai',
  'openrouter',
  'elevenlabs',
  'firecrawl',
  'scrapecreators',
  'monid',
] as const;

export type ByokBalanceProvider = (typeof BYOK_BALANCE_PROVIDERS)[number];

export type ByokBalanceStatus =
  | 'FUNDED'
  | 'EXHAUSTED_ZERO'
  | 'EXHAUSTED_LOCKED'
  | 'ACTIVE_API_SCOPE_ONLY'
  | 'INVALID_KEY'
  | 'NOT_CONFIGURED'
  | 'VAULT_UNAVAILABLE'
  | 'UPSTREAM_ERROR';

export interface ByokProviderBalanceCheck {
  readonly provider: ByokBalanceProvider;
  readonly configured: boolean;
  readonly maskedKey: string | null;
  readonly valid: boolean;
  readonly hasMoney: boolean;
  readonly balanceStatus: ByokBalanceStatus;
  readonly lookupStatus?: Exclude<UserApiKeyLookupResult['status'], 'FOUND'>;
  readonly currentBalanceUsd: number | null;
  readonly currency: string;
  readonly billingScopeGranted: boolean;
  readonly username?: string | null;
  readonly usageUsd?: number | null;
  readonly characterCount?: number | null;
  readonly characterLimit?: number | null;
  readonly charactersRemaining?: number | null;
  readonly httpStatus?: number;
  readonly message: string;
  readonly messageVi: string;
}

export interface CheckByokBalanceDeps {
  readonly lookupKey?: typeof lookupUserApiKey;
  readonly fetchImpl?: typeof fetch;
}

export const CheckByokBalanceInputSchema = z.object({
  providers: z
    .array(z.enum(BYOK_BALANCE_PROVIDERS))
    .min(1)
    .max(6)
    .optional()
    .default(['fal-ai']),
  timeoutMs: z.number().int().min(1000).max(10_000).optional().default(5000),
});

export const CHECK_BYOK_BALANCE_TOOL_DESCRIPTOR: McpToolDescriptor = {
  name: 'sophia_check_byok_balance',
  description:
    'Inspect the authenticated account’s D1-encrypted BYOK provider keys (fal-ai, openrouter, elevenlabs, firecrawl, scrapecreators, monid) in Worker RAM and return masked balance/quota health without exposing raw API keys.',
  annotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
    riskLevel: 'safe',
  },
  inputSchema: {
    type: 'object',
    properties: {
      providers: {
        type: 'array',
        items: { type: 'string', enum: [...BYOK_BALANCE_PROVIDERS] },
        minItems: 1,
        maxItems: 6,
        default: ['fal-ai'],
      },
      timeoutMs: {
        type: 'integer',
        minimum: 1000,
        maximum: 10_000,
        default: 5000,
      },
    },
    additionalProperties: false,
  },
};

const FAL_BILLING_URL = 'https://api.fal.ai/v1/account/billing?expand=credits';
const FAL_MODELS_CHECK_URL =
  'https://api.fal.ai/v1/models/requests/by-endpoint?endpoint_id=fal-ai%2Fflux%2Fdev&limit=1';
const FAL_QUEUE_STATUS_URL =
  'https://queue.fal.run/fal-ai/flux/dev/requests/00000000-0000-0000-0000-000000000000/status';
const OPENROUTER_KEY_URL = 'https://openrouter.ai/api/v1/auth/key';
const ELEVENLABS_USER_URL = 'https://api.elevenlabs.io/v1/user';
const MONID_DISCOVER_URL = 'https://api.monid.ai/v1/discover';

const FAL_EXHAUSTED_REGEX =
  /exhausted\s+balance|user\s+is\s+locked|insufficient\s+(credits|balance|funds)/i;

type FetchOutcome =
  | {
      readonly ok: true;
      readonly status: number;
      readonly text: string;
      readonly json: Record<string, unknown> | null;
    }
  | { readonly ok: false; readonly timedOut: boolean };

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  if (!text) return null;
  try {
    return asRecord(JSON.parse(text));
  } catch {
    return null;
  }
}

async function fetchJsonWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<FetchOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    const text = await res.text();
    return {
      ok: true,
      status: res.status,
      text,
      json: parseJsonObject(text),
    };
  } catch (err) {
    const timedOut =
      controller.signal.aborted || (err instanceof Error && err.name === 'AbortError');
    return { ok: false, timedOut };
  } finally {
    clearTimeout(timer);
  }
}

function buildNotConfiguredResult(provider: ByokBalanceProvider): ByokProviderBalanceCheck {
  return {
    provider,
    configured: false,
    maskedKey: null,
    valid: false,
    hasMoney: false,
    balanceStatus: 'NOT_CONFIGURED',
    currentBalanceUsd: null,
    currency: 'USD',
    billingScopeGranted: false,
    message: 'No BYOK key stored for this provider.',
    messageVi: 'Tài khoản chưa lưu khóa BYOK cho nhà cung cấp này.',
  };
}

function buildVaultUnavailableResult(
  provider: ByokBalanceProvider,
  lookupStatus: Exclude<UserApiKeyLookupResult['status'], 'FOUND'>,
): ByokProviderBalanceCheck {
  return {
    provider,
    configured: false,
    maskedKey: null,
    valid: false,
    hasMoney: false,
    balanceStatus: 'VAULT_UNAVAILABLE',
    lookupStatus,
    currentBalanceUsd: null,
    currency: 'USD',
    billingScopeGranted: false,
    message: `BYOK vault unavailable (${lookupStatus}).`,
    messageVi: `Kho khóa BYOK tạm thời không khả dụng (${lookupStatus}).`,
  };
}

function buildInvalidKeyResult(
  provider: ByokBalanceProvider,
  maskedKey: string,
  httpStatus: number,
): ByokProviderBalanceCheck {
  return {
    provider,
    configured: true,
    maskedKey,
    valid: false,
    hasMoney: false,
    balanceStatus: 'INVALID_KEY',
    currentBalanceUsd: null,
    currency: 'USD',
    billingScopeGranted: false,
    httpStatus,
    message: `Provider rejected BYOK key (HTTP ${httpStatus}).`,
    messageVi: `Nhà cung cấp từ chối khóa BYOK (HTTP ${httpStatus}).`,
  };
}

function buildUpstreamErrorResult(
  provider: ByokBalanceProvider,
  maskedKey: string,
  detail: { readonly timedOut?: boolean; readonly httpStatus?: number },
): ByokProviderBalanceCheck {
  const suffix = detail.timedOut
    ? 'request timed out'
    : `HTTP ${detail.httpStatus ?? 'error'}`;
  const suffixVi = detail.timedOut
    ? 'hết thời gian chờ'
    : `HTTP ${detail.httpStatus ?? 'lỗi'}`;
  return {
    provider,
    configured: true,
    maskedKey,
    valid: false,
    hasMoney: false,
    balanceStatus: 'UPSTREAM_ERROR',
    currentBalanceUsd: null,
    currency: 'USD',
    billingScopeGranted: false,
    httpStatus: detail.httpStatus,
    message: `Upstream balance probe failed (${suffix}).`,
    messageVi: `Kiểm tra số dư nhà cung cấp thất bại (${suffixVi}).`,
  };
}

function buildFalExhaustedLockedResult(
  maskedKey: string,
  httpStatus: number,
): ByokProviderBalanceCheck {
  return {
    provider: 'fal-ai',
    configured: true,
    maskedKey,
    valid: true,
    hasMoney: false,
    balanceStatus: 'EXHAUSTED_LOCKED',
    currentBalanceUsd: 0,
    currency: 'USD',
    billingScopeGranted: false,
    httpStatus,
    message: 'fal.ai balance is exhausted or account is locked.',
    messageVi: 'Số dư fal.ai đã hết hoặc tài khoản đang bị khóa do hết tín dụng.',
  };
}

function isFalExhaustedResponse(outcome: FetchOutcome): boolean {
  if (!outcome.ok) return false;
  if (outcome.status === 402) return true;
  return (outcome.status === 403 || outcome.status === 404) && FAL_EXHAUSTED_REGEX.test(outcome.text);
}

async function probeFalApiScopeFallback(
  trimmedKey: string,
  maskedKey: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<ByokProviderBalanceCheck> {
  const headers = { Authorization: `Key ${trimmedKey}`, Accept: 'application/json' };
  const [modelsRes, queueRes] = await Promise.all([
    fetchJsonWithTimeout(fetchImpl, FAL_MODELS_CHECK_URL, headers, timeoutMs),
    fetchJsonWithTimeout(fetchImpl, FAL_QUEUE_STATUS_URL, headers, timeoutMs),
  ]);

  if (isFalExhaustedResponse(modelsRes)) {
    return buildFalExhaustedLockedResult(maskedKey, modelsRes.ok ? modelsRes.status : 402);
  }
  if (isFalExhaustedResponse(queueRes)) {
    return buildFalExhaustedLockedResult(maskedKey, queueRes.ok ? queueRes.status : 402);
  }
  if ((modelsRes.ok && modelsRes.status === 401) || (queueRes.ok && queueRes.status === 401)) {
    return buildInvalidKeyResult('fal-ai', maskedKey, 401);
  }
  if (modelsRes.ok && modelsRes.status === 200) {
    return {
      provider: 'fal-ai',
      configured: true,
      maskedKey,
      valid: true,
      hasMoney: true,
      balanceStatus: 'ACTIVE_API_SCOPE_ONLY',
      currentBalanceUsd: null,
      currency: 'USD',
      billingScopeGranted: false,
      httpStatus: 200,
      message: 'fal.ai key is active (API scope only; billing balance requires ADMIN key).',
      messageVi: 'Khóa fal.ai đang hoạt động (chỉ có quyền API; cần khóa ADMIN để xem số dư chi tiết).',
    };
  }
  return buildUpstreamErrorResult('fal-ai', maskedKey, {
    timedOut: !modelsRes.ok && modelsRes.timedOut,
    httpStatus: modelsRes.ok ? modelsRes.status : undefined,
  });
}

function buildFalBillingSuccessResult(
  json: Record<string, unknown> | null,
  maskedKey: string,
): ByokProviderBalanceCheck | null {
  const credits = asRecord(json?.credits);
  const bal = asFiniteNumber(credits?.current_balance);
  if (bal === null) return null;
  const currency =
    typeof credits?.currency === 'string' && credits.currency.trim()
      ? credits.currency.trim()
      : 'USD';
  const username = typeof json?.username === 'string' ? json.username : null;
  const hasMoney = bal > 0;
  return {
    provider: 'fal-ai',
    configured: true,
    maskedKey,
    valid: true,
    hasMoney,
    balanceStatus: hasMoney ? 'FUNDED' : 'EXHAUSTED_ZERO',
    currentBalanceUsd: bal,
    currency,
    billingScopeGranted: true,
    username,
    httpStatus: 200,
    message: hasMoney
      ? `fal.ai balance is $${bal.toFixed(2)} ${currency}.`
      : 'fal.ai credit balance is $0.00.',
    messageVi: hasMoney
      ? `Số dư fal.ai hiện còn $${bal.toFixed(2)} ${currency}.`
      : 'Số dư tín dụng fal.ai hiện bằng $0.00.',
  };
}

async function probeFalAiBalance(
  trimmedKey: string,
  maskedKey: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<ByokProviderBalanceCheck> {
  const headers = { Authorization: `Key ${trimmedKey}`, Accept: 'application/json' };
  const billingRes = await fetchJsonWithTimeout(fetchImpl, FAL_BILLING_URL, headers, timeoutMs);
  if (!billingRes.ok) {
    return buildUpstreamErrorResult('fal-ai', maskedKey, { timedOut: billingRes.timedOut });
  }
  if (billingRes.status === 401) {
    return buildInvalidKeyResult('fal-ai', maskedKey, 401);
  }
  if (isFalExhaustedResponse(billingRes)) {
    return buildFalExhaustedLockedResult(maskedKey, billingRes.status);
  }
  if (billingRes.status === 200) {
    const parsedBilling = buildFalBillingSuccessResult(billingRes.json, maskedKey);
    if (parsedBilling) return parsedBilling;
  }
  if (billingRes.status === 403 || billingRes.status === 404) {
    return probeFalApiScopeFallback(trimmedKey, maskedKey, fetchImpl, timeoutMs);
  }
  return buildUpstreamErrorResult('fal-ai', maskedKey, { httpStatus: billingRes.status });
}

async function probeOpenRouterBalance(
  trimmedKey: string,
  maskedKey: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<ByokProviderBalanceCheck> {
  const headers = { Authorization: `Bearer ${trimmedKey}`, Accept: 'application/json' };
  const res = await fetchJsonWithTimeout(fetchImpl, OPENROUTER_KEY_URL, headers, timeoutMs);
  if (!res.ok) {
    return buildUpstreamErrorResult('openrouter', maskedKey, { timedOut: res.timedOut });
  }
  if (res.status === 401 || res.status === 403) {
    return buildInvalidKeyResult('openrouter', maskedKey, res.status);
  }
  if (res.status === 402) {
    return {
      provider: 'openrouter',
      configured: true,
      maskedKey,
      valid: true,
      hasMoney: false,
      balanceStatus: 'EXHAUSTED_LOCKED',
      currentBalanceUsd: 0,
      currency: 'USD',
      billingScopeGranted: true,
      httpStatus: 402,
      message: 'OpenRouter balance is exhausted.',
      messageVi: 'Số dư OpenRouter đã hết.',
    };
  }
  if (res.status !== 200) {
    return buildUpstreamErrorResult('openrouter', maskedKey, { httpStatus: res.status });
  }
  const data = asRecord(res.json?.data);
  if (!data) {
    return buildUpstreamErrorResult('openrouter', maskedKey, { httpStatus: 200 });
  }
  const limitRemaining = asFiniteNumber(data.limit_remaining);
  const usageUsd = asFiniteNumber(data.usage);
  const hasMoney = limitRemaining === null ? true : limitRemaining > 0;
  return {
    provider: 'openrouter',
    configured: true,
    maskedKey,
    valid: true,
    hasMoney,
    balanceStatus: hasMoney ? 'FUNDED' : 'EXHAUSTED_ZERO',
    currentBalanceUsd: limitRemaining,
    currency: 'USD',
    billingScopeGranted: true,
    usageUsd,
    httpStatus: 200,
    message:
      limitRemaining === null
        ? 'OpenRouter key is active with no key-level spend limit.'
        : `OpenRouter remaining credit limit is $${limitRemaining.toFixed(2)} USD.`,
    messageVi:
      limitRemaining === null
        ? 'Khóa OpenRouter đang hoạt động (không đặt giới hạn chi tiêu theo khóa).'
        : `Hạn mức còn lại của khóa OpenRouter là $${limitRemaining.toFixed(2)} USD.`,
  };
}

async function probeElevenLabsBalance(
  trimmedKey: string,
  maskedKey: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<ByokProviderBalanceCheck> {
  const headers = { 'xi-api-key': trimmedKey, Accept: 'application/json' };
  const res = await fetchJsonWithTimeout(fetchImpl, ELEVENLABS_USER_URL, headers, timeoutMs);
  if (!res.ok) {
    return buildUpstreamErrorResult('elevenlabs', maskedKey, { timedOut: res.timedOut });
  }
  if (res.status === 401 || res.status === 403) {
    return buildInvalidKeyResult('elevenlabs', maskedKey, res.status);
  }
  if (res.status !== 200) {
    return buildUpstreamErrorResult('elevenlabs', maskedKey, { httpStatus: res.status });
  }
  const sub = asRecord(res.json?.subscription);
  if (!sub) {
    return buildUpstreamErrorResult('elevenlabs', maskedKey, { httpStatus: 200 });
  }
  const characterCount = asFiniteNumber(sub.character_count);
  const characterLimit = asFiniteNumber(sub.character_limit);
  const charactersRemaining =
    characterCount !== null && characterLimit !== null
      ? Math.max(0, characterLimit - characterCount)
      : null;
  const hasMoney = charactersRemaining === null ? true : charactersRemaining > 0;
  return {
    provider: 'elevenlabs',
    configured: true,
    maskedKey,
    valid: true,
    hasMoney,
    balanceStatus: hasMoney ? 'FUNDED' : 'EXHAUSTED_ZERO',
    currentBalanceUsd: null,
    currency: 'CHARACTERS',
    billingScopeGranted: true,
    characterCount,
    characterLimit,
    charactersRemaining,
    httpStatus: 200,
    message:
      charactersRemaining === null
        ? 'ElevenLabs key is active.'
        : `ElevenLabs remaining quota: ${charactersRemaining} characters.`,
    messageVi:
      charactersRemaining === null
        ? 'Khóa ElevenLabs đang hoạt động.'
        : `Hạn mức ký tự ElevenLabs còn lại: ${charactersRemaining} ký tự.`,
  };
}

async function probeMonidBalance(
  trimmedKey: string,
  maskedKey: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<ByokProviderBalanceCheck> {
  const formatCheck = validateDeepResearchByokKeyFormat('monid', trimmedKey);
  if (!formatCheck.ok) {
    return buildInvalidKeyResult('monid', maskedKey, 400);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(MONID_DISCOVER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${trimmedKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query: 'saas', limit: 1 }),
      redirect: 'error',
      signal: controller.signal,
    });
    if (res.status === 401 || res.status === 403) {
      return buildInvalidKeyResult('monid', maskedKey, res.status);
    }
    if (res.status === 402) {
      return {
        provider: 'monid',
        configured: true,
        maskedKey,
        valid: true,
        hasMoney: false,
        balanceStatus: 'EXHAUSTED_LOCKED',
        currentBalanceUsd: 0,
        currency: 'USD',
        billingScopeGranted: false,
        httpStatus: 402,
        message: 'Monid.ai account balance is exhausted.',
        messageVi: 'Số dư tài khoản Monid.ai đã hết.',
      };
    }
    if (!res.ok) {
      return buildUpstreamErrorResult('monid', maskedKey, { httpStatus: res.status });
    }
    return {
      provider: 'monid',
      configured: true,
      maskedKey,
      valid: true,
      hasMoney: true,
      balanceStatus: 'ACTIVE_API_SCOPE_ONLY',
      currentBalanceUsd: null,
      currency: 'USD',
      billingScopeGranted: false,
      httpStatus: res.status,
      message: 'Monid.ai key verified via free $0.00 /v1/discover endpoint.',
      messageVi: 'Khóa Monid.ai đã xác thực qua cổng /v1/discover miễn phí ($0.00).',
    };
  } catch (err) {
    const timedOut =
      controller.signal.aborted || (err instanceof Error && err.name === 'AbortError');
    return buildUpstreamErrorResult('monid', maskedKey, { timedOut });
  } finally {
    clearTimeout(timer);
  }
}

function probeNonDestructiveResearchProvider(
  provider: 'firecrawl' | 'scrapecreators',
  trimmedKey: string,
  maskedKey: string,
): ByokProviderBalanceCheck {
  const formatCheck = validateDeepResearchByokKeyFormat(provider, trimmedKey);
  if (!formatCheck.ok) {
    return buildInvalidKeyResult(provider, maskedKey, 400);
  }
  const label = provider === 'firecrawl' ? 'Firecrawl' : 'ScrapeCreators';
  return {
    provider,
    configured: true,
    maskedKey,
    valid: true,
    hasMoney: true,
    balanceStatus: 'ACTIVE_API_SCOPE_ONLY',
    currentBalanceUsd: null,
    currency: 'USD',
    billingScopeGranted: false,
    httpStatus: 200,
    message: `${label} key is configured and format-valid (non-destructive $0.00 check; scraping credits not consumed).`,
    messageVi: `Khóa ${label} đã được cấu hình và đúng định dạng (kiểm tra an toàn $0.00 không tốn credit cào dữ liệu).`,
  };
}

async function inspectSingleProvider(
  ownerId: string,
  provider: ByokBalanceProvider,
  timeoutMs: number,
  lookupKey: typeof lookupUserApiKey,
  fetchImpl: typeof fetch,
): Promise<ByokProviderBalanceCheck> {
  const lookup = await lookupKey(ownerId, provider);
  if (lookup.status === 'NOT_CONFIGURED') {
    return buildNotConfiguredResult(provider);
  }
  if (lookup.status !== 'FOUND') {
    return buildVaultUnavailableResult(provider, lookup.status);
  }
  const trimmedKey = lookup.key.trim();
  const maskedKey = maskApiKey(trimmedKey) || '****';
  if (!trimmedKey) {
    return buildInvalidKeyResult(provider, maskedKey, 401);
  }
  if (provider === 'fal-ai') {
    return probeFalAiBalance(trimmedKey, maskedKey, fetchImpl, timeoutMs);
  }
  if (provider === 'openrouter') {
    return probeOpenRouterBalance(trimmedKey, maskedKey, fetchImpl, timeoutMs);
  }
  if (provider === 'firecrawl' || provider === 'scrapecreators') {
    return probeNonDestructiveResearchProvider(provider, trimmedKey, maskedKey);
  }
  if (provider === 'monid') {
    return probeMonidBalance(trimmedKey, maskedKey, fetchImpl, timeoutMs);
  }
  return probeElevenLabsBalance(trimmedKey, maskedKey, fetchImpl, timeoutMs);
}

export async function executeCheckByokBalanceTool(
  rawArgs: unknown,
  context: McpToolCallContext,
  deps?: CheckByokBalanceDeps,
): Promise<ToolExecutionResult> {
  const ownerId = context.ownerId?.trim() ?? '';
  if (!ownerId) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: 'Authenticated ownerId is required to inspect BYOK balances.',
    };
  }

  const parsed = CheckByokBalanceInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: parsed.error.issues[0]?.message ?? 'Invalid BYOK balance check parameters',
    };
  }

  const uniqueProviders = Array.from(new Set(parsed.data.providers));
  const lookupKey = deps?.lookupKey ?? lookupUserApiKey;
  const fetchImpl = deps?.fetchImpl ?? globalThis.fetch;

  const providers = await Promise.all(
    uniqueProviders.map((provider) =>
      inspectSingleProvider(ownerId, provider, parsed.data.timeoutMs, lookupKey, fetchImpl),
    ),
  );

  return {
    ok: true,
    data: {
      ownerId,
      checkedAtIso: new Date().toISOString(),
      providers,
      summary: {
        requestedCount: providers.length,
        configuredCount: providers.filter((p) => p.configured).length,
        fundedCount: providers.filter((p) => p.hasMoney).length,
        exhaustedCount: providers.filter(
          (p) => p.balanceStatus === 'EXHAUSTED_ZERO' || p.balanceStatus === 'EXHAUSTED_LOCKED',
        ).length,
      },
    },
  };
}
