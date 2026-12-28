/**
 * Provider-Agnostic Key Validation Dispatcher
 * Layer: TREE (Business Logic)
 */

import { MIN_LENGTH, type ValidatorProvider, type ValidatorResult } from './types';
import { sanitizeCredential, shortFail, isMaskedCredential } from './credential-sanitizer';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { parseByokS3StorageConfig } from '@/seed/storage/byok-s3-presign';
import { parseSocialRelayConfig } from '@/tree/publishing/social-relay-adapter';
import {
  isProVideoByokProvider,
  validateProVideoByokKeyFormat,
  type ProVideoByokProvider,
} from '../pro-video-provider-catalog';
import {
  isDeepResearchByokProvider,
  validateDeepResearchByokKeyFormat,
  type DeepResearchByokProvider,
} from '../deep-research-provider-catalog';
import {
  validateOpenRouter,
  validateAnthropic,
  validateElevenLabs,
  validateDID,
  validateMuapi,
  validateApollo,
  validateHunter,
  validateReplicate,
  validateFalAI,
  validateWaveSpeed,
  validateHeyGen,
} from './provider-rules';

function readFirstTrimmedField(obj: Record<string, unknown>, keys: readonly string[]): string {
  for (const k of keys) {
    const val = obj[k];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

function parseJsonObject(key: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(key.trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function validateOptionalRedirectUri(obj: Record<string, unknown>): boolean {
  const raw = obj.redirectUri !== undefined ? obj.redirectUri : obj.redirect_uri;
  if (raw === undefined || raw === null || raw === '') return true;
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return true;
  try {
    assertSafePublicHttpsUrl(trimmed);
    return true;
  } catch {
    return false;
  }
}

function validateYouTubeOAuthJson(key: string): ValidatorResult {
  const parsed = parseJsonObject(key);
  if (!parsed) return shortFail();
  const cid = readFirstTrimmedField(parsed, ['clientId', 'client_id']);
  const sec = readFirstTrimmedField(parsed, ['clientSecret', 'client_secret']);
  if (cid.length === 0 || sec.length === 0) return shortFail();
  if (!validateOptionalRedirectUri(parsed)) return shortFail();
  return { ok: true };
}

function validateTikTokOAuthJson(key: string): ValidatorResult {
  const parsed = parseJsonObject(key);
  if (!parsed) return shortFail();
  const clientKey = readFirstTrimmedField(parsed, ['clientKey', 'client_key', 'clientId']);
  const clientSecret = readFirstTrimmedField(parsed, ['clientSecret', 'client_secret']);
  if (clientKey.length < 6 || clientSecret.length < 8) return shortFail();
  if (!validateOptionalRedirectUri(parsed)) return shortFail();
  return { ok: true };
}

function validateInstagramOAuthJson(key: string): ValidatorResult {
  const parsed = parseJsonObject(key);
  if (!parsed) return shortFail();
  const appId = readFirstTrimmedField(parsed, ['appId', 'app_id', 'clientId']);
  const appSecret = readFirstTrimmedField(parsed, ['appSecret', 'app_secret', 'clientSecret']);
  if (appId.length < 6 || appSecret.length < 8) return shortFail();
  if (!validateOptionalRedirectUri(parsed)) return shortFail();
  return { ok: true };
}

function validateProVideoProvider(provider: ProVideoByokProvider, key: string): ValidatorResult {
  const result = validateProVideoByokKeyFormat(provider, key);
  return result.ok ? { ok: true } : shortFail();
}

function validateDeepResearchProvider(
  provider: DeepResearchByokProvider,
  key: string,
): ValidatorResult {
  const result = validateDeepResearchByokKeyFormat(provider, key);
  return result.ok ? { ok: true } : shortFail();
}

const PROVIDER_VALIDATORS: Readonly<Record<ValidatorProvider, (key: string) => ValidatorResult>> = {
  openrouter: validateOpenRouter,
  anthropic: validateAnthropic,
  elevenlabs: validateElevenLabs,
  'd-id': validateDID,
  muapi: validateMuapi,
  apollo: validateApollo,
  hunter: validateHunter,
  replicate: validateReplicate,
  'fal-ai': validateFalAI,
  wavespeed: validateWaveSpeed,
  heygen: validateHeyGen,
  s3_storage: (key) => (parseByokS3StorageConfig(key.trim()) ? { ok: true } : shortFail()),
  social_relay: (key) => (parseSocialRelayConfig(key.trim()) ? { ok: true } : shortFail()),
  youtube_oauth: validateYouTubeOAuthJson,
  tiktok_oauth: validateTikTokOAuthJson,
  instagram_oauth: validateInstagramOAuthJson,
  inngest: (key) => {
    const cleaned = sanitizeCredential(key);
    return cleaned.length >= MIN_LENGTH && !/\s/.test(cleaned) ? { ok: true } : shortFail();
  },
  screenshotone: (key) => validateProVideoProvider('screenshotone', key),
  urlbox: (key) => validateProVideoProvider('urlbox', key),
  shotstack: (key) => validateProVideoProvider('shotstack', key),
  creatomate: (key) => validateProVideoProvider('creatomate', key),
  firecrawl: (key) => validateDeepResearchProvider('firecrawl', key),
  scrapecreators: (key) => validateDeepResearchProvider('scrapecreators', key),
  monid: (key) => validateDeepResearchProvider('monid', key),
};

/**
 * Provider-agnostic dispatcher used by the form. Falls back to length-only
 * check for any provider not explicitly enumerated (defensive forward-compat).
 */
export function validateProviderKey(provider: ValidatorProvider, key: string): ValidatorResult {
  if (isMaskedCredential(key)) return { ok: false, errorKey: 'byok.validate.too_short' };
  if (isProVideoByokProvider(provider)) return validateProVideoProvider(provider, key);
  if (isDeepResearchByokProvider(provider)) return validateDeepResearchProvider(provider, key);
  const validator = Object.hasOwn(PROVIDER_VALIDATORS, provider)
    ? PROVIDER_VALIDATORS[provider]
    : undefined;
  if (validator) return validator(key);
  const trimmed = sanitizeCredential(key);
  return trimmed.length >= MIN_LENGTH ? { ok: true } : shortFail();
}
