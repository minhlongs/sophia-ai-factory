/**
 * Provider Health Probe Endpoints & Result Contracts.
 *
 * Defines lightweight upstream probe targets and result structures.
 *
 * @module tree/byok/provider-probe-endpoints
 */

import type { ProviderHealthStatus } from '@/tree/byok/provider-health-checker';
import { getDIDAuthHeaders } from './validators/provider-rules';

export interface ProbeTarget {
  url: string;
  method: 'GET' | 'POST';
  headers: (k: string) => Record<string, string> | null;
}

export const PROBE_TARGETS: Record<string, ProbeTarget> = {
  'fal-ai': {
    // Authenticated, read-only request listing (API preset); never submits a model job.
    // Confirms access to this endpoint, not generation permissions or available credit.
    url: 'https://api.fal.ai/v1/models/requests/by-endpoint?endpoint_id=fal-ai%2Fflux%2Fdev&limit=1',
    method: 'GET',
    headers: (k) => ({ Authorization: `Key ${k}` }),
  },
  openrouter: {
    url: 'https://openrouter.ai/api/v1/auth/key',
    method: 'GET',
    headers: (k) => ({ Authorization: `Bearer ${k}` }),
  },
  elevenlabs: {
    url: 'https://api.elevenlabs.io/v1/user',
    method: 'GET',
    headers: (k) => ({ 'xi-api-key': k }),
  },
  'd-id': {
    url: 'https://api.d-id.com/credits',
    method: 'GET',
    headers: getDIDAuthHeaders,
  },
  heygen: {
    url: 'https://api.heygen.com/v3/users/me',
    method: 'GET',
    headers: (k) => ({ 'x-api-key': k, accept: 'application/json' }),
  },
  anthropic: {
    url: 'https://api.anthropic.com/v1/models?limit=1',
    method: 'GET',
    headers: (k) => ({ 'x-api-key': k, 'anthropic-version': '2023-06-01' }),
  },
  muapi: {
    url: 'https://api.muapi.ai/api/v1/key/info',
    method: 'GET',
    headers: (k) => ({ 'x-api-key': k }),
  },
  apollo: {
    url: 'https://api.apollo.io/api/v1/auth/health',
    method: 'GET',
    headers: (k) => ({ 'x-api-key': k }),
  },
  replicate: {
    url: 'https://api.replicate.com/v1/account',
    method: 'GET',
    headers: (k) => ({ Authorization: `Bearer ${k}` }),
  },
  wavespeed: {
    // Authenticated $0.00 read-only balance probe; never submits a model job.
    url: 'https://api.wavespeed.ai/api/v3/balance',
    method: 'GET',
    headers: (k) => ({ Authorization: `Bearer ${k}` }),
  },
};

export type FalBalanceStatus =
  | 'FUNDED'
  | 'EXHAUSTED_ZERO'
  | 'EXHAUSTED_LOCKED'
  | 'ACTIVE_API_SCOPE_ONLY'
  | 'INVALID_KEY'
  | 'UNAVAILABLE';

export interface ProbeResult {
  ok: boolean;
  valid: boolean;
  provider: string;
  status: ProviderHealthStatus;
  latencyMs: number;
  message: string;
  message_vi: string;
  maskedKey: string;
  httpStatus?: number;
  balanceUsd?: number | null;
  currency?: string;
  hasMoney?: boolean;
  billingScopeGranted?: boolean;
  balanceStatus?: FalBalanceStatus;
}
