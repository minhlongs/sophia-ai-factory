/**
 * Provider-Specific Key Format Validation Rules
 * Layer: TREE (Business Logic)
 */

import { MIN_LENGTH, type ValidatorResult } from './types';
import { sanitizeCredential, safeBase64, shortFail } from './credential-sanitizer';

const OPENROUTER_RE = /^sk-or-[A-Za-z0-9_-]+$/;
const ANTHROPIC_RE = /^sk-ant-[A-Za-z0-9_-]+$/;
const ELEVENLABS_RE = /^[A-Za-z0-9_-]{20,}$/;
const MUAPI_RE = /^[A-Za-z0-9_-]{20,}$/;
const APOLLO_RE = /^[A-Za-z0-9_-]{20,}$/;
const HUNTER_RE = /^[A-Za-z0-9_-]{20,}$/;
const REPLICATE_RE = /^r8_[A-Za-z0-9_-]{32,}$/;
const HEYGEN_RE = /^[A-Za-z0-9+/=_-]{16,}$/;
const DID_USERNAME_PASSWORD_RE = /^[^:\s]+:\S+$/;
const DID_BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function testRegex(key: string, regex: RegExp, errorKey: string): ValidatorResult {
  const trimmed = sanitizeCredential(key);
  if (trimmed.length < MIN_LENGTH) return shortFail();
  return regex.test(trimmed) ? { ok: true } : { ok: false, errorKey };
}

export function validateOpenRouter(key: string): ValidatorResult {
  return testRegex(key, OPENROUTER_RE, 'byok.validate.openrouter.format');
}

export function validateAnthropic(key: string): ValidatorResult {
  return testRegex(key, ANTHROPIC_RE, 'byok.validate.anthropic.format');
}

export function validateElevenLabs(key: string): ValidatorResult {
  return testRegex(key, ELEVENLABS_RE, 'byok.validate.elevenlabs.format');
}

export function validateDID(key: string): ValidatorResult {
  const trimmed = sanitizeCredential(key);
  const token = trimmed.replace(/^Basic\s+/i, '');
  if (token.length < MIN_LENGTH) return shortFail();
  if (DID_USERNAME_PASSWORD_RE.test(token)) return { ok: true, autoEncoded: safeBase64(token) };
  if (!DID_BASE64_RE.test(token) || token.length % 4 === 1) return { ok: false, errorKey: 'byok.validate.did.format' };
  return token === trimmed ? { ok: true } : { ok: true, autoEncoded: token };
}

export function getDIDAuthHeaders(key: string): { Authorization: string } | null {
  const validated = validateDID(key);
  return validated.ok ? { Authorization: `Basic ${validated.autoEncoded ?? sanitizeCredential(key)}` } : null;
}

export function validateMuapi(key: string): ValidatorResult {
  return testRegex(key, MUAPI_RE, 'byok.validate.muapi.format');
}

export function validateApollo(key: string): ValidatorResult {
  return testRegex(key, APOLLO_RE, 'byok.validate.apollo.format');
}

export function validateHunter(key: string): ValidatorResult {
  return testRegex(key, HUNTER_RE, 'byok.validate.hunter.format');
}

export function validateReplicate(key: string): ValidatorResult {
  return testRegex(key, REPLICATE_RE, 'byok.validate.replicate.format');
}

// fal credentials are opaque; syntax checks do not authenticate the key.
const FAL_AI_RE = /^[\x21-\x7E]{10,4096}$/;

export function validateFalAI(key: string): ValidatorResult {
  return FAL_AI_RE.test(key) ? { ok: true } : { ok: false, errorKey: 'byok.validate.falai.format' };
}

const WAVESPEED_RE = /^[\x21-\x7E]{16,512}$/;
const WAVESPEED_URL_RE = /^https?:\/\//i;

export function validateWaveSpeed(key: string): ValidatorResult {
  const trimmed = sanitizeCredential(key);
  if (trimmed.length < MIN_LENGTH) return shortFail();
  if (WAVESPEED_URL_RE.test(trimmed) || !WAVESPEED_RE.test(trimmed)) {
    return { ok: false, errorKey: 'byok.validate.wavespeed.format' };
  }
  return { ok: true };
}

export function validateHeyGen(key: string): ValidatorResult {
  return testRegex(key, HEYGEN_RE, 'byok.validate.heygen.format');
}
