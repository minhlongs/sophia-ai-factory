/**
 * Thin Apache-2.0 HTTP/MCP adapter to a private black-box ZAi MCP Worker.
 *
 * Contains ZERO proprietary ZAi formulas or prompt templates. Enforces SSRF
 * validation, Web Crypto HMAC-SHA256 signing, redirect rejection, and a hard
 * 4500ms timeout — gracefully falling back to `BasicLocalStrategy` on any error.
 *
 * Layer: tree/zai-bridge (imports seed security primitives only)
 * @module tree/zai-bridge/remote-zai-mcp-adapter
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { BasicLocalStrategy } from './basic-local-strategy';
import type {
  IZAiIntelligenceProvider,
  ZAiCapabilities,
  ZAiCompiledPack,
  ZAiCompileRequest,
  ZAiEvScoreBand,
  ZAiStoryboardSegment,
} from './zai-intelligence-types';

export const DEFAULT_ZAI_MCP_TIMEOUT_MS = 4500 as const;

export interface RemoteZAiMcpAdapterOptions {
  readonly endpoint: string;
  readonly apiKey: string;
  readonly signingSecret?: string;
  readonly timeoutMs?: number;
  readonly fallback?: BasicLocalStrategy;
}

const VALID_EV_BANDS: ReadonlySet<string> = new Set<ZAiEvScoreBand>([
  'UNSCORED_LOCAL_OSS', 'LOW', 'MEDIUM', 'HIGH', 'ELITE',
]);

async function signPayloadHmacSha256(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

function isValidSegment(item: unknown): item is ZAiStoryboardSegment {
  if (!item || typeof item !== 'object') return false;
  const s = item as Record<string, unknown>;
  return (
    typeof s.id === 'string' &&
    typeof s.startSec === 'number' && Number.isFinite(s.startSec) && s.startSec >= 0 &&
    typeof s.endSec === 'number' && Number.isFinite(s.endSec) && s.endSec > s.startSec &&
    typeof s.visualRole === 'string' &&
    typeof s.narration === 'string' && typeof s.onScreenText === 'string'
  );
}

function parseRemotePack(payload: unknown): ZAiCompiledPack | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const data = (root.result && typeof root.result === 'object' ? root.result : root) as Record<string, unknown>;
  if (
    data.aspectRatio !== '9:16' || data.resolution !== '1080x1920' ||
    data.layout !== 'split_screen_60_40' ||
    typeof data.totalDurationSec !== 'number' || !Number.isFinite(data.totalDurationSec) || data.totalDurationSec <= 0 ||
    !Array.isArray(data.hooks) || data.hooks.length === 0 || data.hooks.length > 7 ||
    !data.hooks.every((h) => typeof h === 'string') ||
    !Array.isArray(data.segments) || data.segments.length === 0 || data.segments.length > 20 ||
    !data.segments.every(isValidSegment) ||
    typeof data.evScoreBand !== 'string' || !VALID_EV_BANDS.has(data.evScoreBand)
  ) {
    return null;
  }
  return {
    providerMode: 'remote_zai_blackbox_mcp',
    aspectRatio: '9:16',
    resolution: '1080x1920',
    layout: 'split_screen_60_40',
    totalDurationSec: data.totalDurationSec,
    hookCount: data.hooks.length,
    hooks: data.hooks,
    segments: data.segments,
    evScoreBand: data.evScoreBand as ZAiEvScoreBand,
    fallbackUsed: false,
  };
}

export class RemoteZAiMcpAdapter implements IZAiIntelligenceProvider {
  readonly capabilities: ZAiCapabilities = {
    mode: 'remote_zai_blackbox_mcp',
    maxHooks: 7,
    hasEvRadar: true,
  };

  private readonly endpoint: string;
  private readonly apiKey: string;
  private readonly signingSecret: string;
  private readonly timeoutMs: number;
  private readonly fallback: BasicLocalStrategy;

  constructor(options: RemoteZAiMcpAdapterOptions) {
    this.endpoint = options.endpoint;
    this.apiKey = options.apiKey;
    this.signingSecret = options.signingSecret?.trim() || options.apiKey;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_ZAI_MCP_TIMEOUT_MS;
    this.fallback = options.fallback ?? new BasicLocalStrategy();
  }

  async compileStoryboard(input: ZAiCompileRequest): Promise<ZAiCompiledPack> {
    try {
      const safeUrl = assertSafePublicHttpsUrl(this.endpoint);
      const rawBody = JSON.stringify({
        jsonrpc: '2.0',
        id: 'zai-compile-storyboard',
        method: 'tools/call',
        params: { name: 'compile_storyboard', arguments: input },
      });
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signature = await signPayloadHmacSha256(this.signingSecret, `${timestamp}.${rawBody}`);

      const res = await fetchRejectRedirects(safeUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          'X-Zai-Timestamp': timestamp,
          'X-Zai-Signature': signature,
        },
        body: rawBody,
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!res.ok) {
        await res.body?.cancel().catch(() => undefined);
        throw new Error(`http_${res.status}`);
      }
      const parsed = parseRemotePack(await res.json());
      if (!parsed) {
        throw new Error('invalid_remote_schema');
      }
      return parsed;
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'remote_zai_error';
      const localPack = await this.fallback.compileStoryboard(input);
      return { ...localPack, fallbackUsed: true, fallbackReason: reason };
    }
  }
}
