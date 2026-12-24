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

function readTrimmedField(obj: Record<string, unknown>, a: string, b: string): string {
  const val = typeof obj[a] === 'string' ? obj[a] : typeof obj[b] === 'string' ? obj[b] : '';
  return val.trim();
}

function validateYouTubeOAuthJson(key: string): ValidatorResult {
  try {
    const parsed = JSON.parse(key.trim()) as Record<string, unknown>;
    const cid = readTrimmedField(parsed, 'clientId', 'client_id');
    const sec = readTrimmedField(parsed, 'clientSecret', 'client_secret');
    if (cid.length === 0 || sec.length === 0) return shortFail();
    const redirectUri = readTrimmedField(parsed, 'redirectUri', 'redirect_uri');
    if (redirectUri.length > 0) {
      assertSafePublicHttpsUrl(redirectUri);
    }
    return { ok: true };
  } catch {
    return shortFail();
  }
}

function validateProVideoProvider(provider: ProVideoByokProvider, key: string): ValidatorResult {
  const result = validateProVideoByokKeyFormat(provider, key);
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
  inngest: (key) => {
    const cleaned = sanitizeCredential(key);
    return cleaned.length >= MIN_LENGTH && !/\s/.test(cleaned) ? { ok: true } : shortFail();
  },
  screenshotone: (key) => validateProVideoProvider('screenshotone', key),
  urlbox: (key) => validateProVideoProvider('urlbox', key),
  shotstack: (key) => validateProVideoProvider('shotstack', key),
  creatomate: (key) => validateProVideoProvider('creatomate', key),
};

/**
 * Provider-agnostic dispatcher used by the form. Falls back to length-only
 * check for any provider not explicitly enumerated (defensive forward-compat).
 */
export function validateProviderKey(provider: ValidatorProvider, key: string): ValidatorResult {
  if (isMaskedCredential(key)) return { ok: false, errorKey: 'byok.validate.too_short' };
  if (isProVideoByokProvider(provider)) return validateProVideoProvider(provider, key);
  const validator = Object.hasOwn(PROVIDER_VALIDATORS, provider)
    ? PROVIDER_VALIDATORS[provider]
    : undefined;
  if (validator) return validator(key);
  const trimmed = sanitizeCredential(key);
  return trimmed.length >= MIN_LENGTH ? { ok: true } : shortFail();
}
