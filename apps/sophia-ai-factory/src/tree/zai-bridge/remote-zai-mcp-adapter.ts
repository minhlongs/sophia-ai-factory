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

import {
  assertSafePublicHttpsUrl,
  isSafePublicHttpsUrl,
} from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { BasicLocalStrategy } from './basic-local-strategy';
import { parseRemotePack } from './parse-zai-remote-pack';
import type {
  IZAiIntelligenceProvider,
  ZAiCapabilities,
  ZAiCompiledPack,
  ZAiCompileRequest,
} from './zai-intelligence-types';

export const DEFAULT_ZAI_MCP_TIMEOUT_MS = 4500 as const;
export const ZAI_COMPILE_TOOL_NAME = 'zai_compile_viral_pack' as const;

export interface RemoteZAiMcpAdapterOptions {
  readonly endpoint: string;
  readonly apiKey: string;
  readonly signingSecret?: string;
  readonly timeoutMs?: number;
  readonly fallback?: BasicLocalStrategy;
  readonly fetchImpl?: typeof fetch;
}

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

function resolveOfferUrl(input: ZAiCompileRequest): string {
  const trimmedUrl = input.productUrl?.trim();
  if (trimmedUrl && trimmedUrl.length <= 512 && isSafePublicHttpsUrl(trimmedUrl)) {
    return trimmedUrl;
  }
  const slug =
    input.productName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64) || 'offer';
  return `https://aff.mekongmind.com/deals/${slug}`;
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
  private readonly fetchImpl?: typeof fetch;

  constructor(options: RemoteZAiMcpAdapterOptions) {
    this.endpoint = options.endpoint;
    this.apiKey = options.apiKey;
    this.signingSecret = options.signingSecret?.trim() || options.apiKey;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_ZAI_MCP_TIMEOUT_MS;
    this.fallback = options.fallback ?? new BasicLocalStrategy();
    this.fetchImpl = options.fetchImpl;
  }

  private async dispatchPost(url: string, init: RequestInit): Promise<Response> {
    if (!this.fetchImpl) {
      return fetchRejectRedirects(url, init);
    }
    const res = await this.fetchImpl(url, { ...init, redirect: 'manual' });
    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel().catch(() => undefined);
      throw new Error(`HTTP redirect rejected: ${res.status}`);
    }
    return res;
  }

  async compileStoryboard(input: ZAiCompileRequest): Promise<ZAiCompiledPack> {
    try {
      const safeUrl = assertSafePublicHttpsUrl(this.endpoint);
      const rawDuration = input.durationSeconds;
      const durationSec =
        typeof rawDuration === 'number' && Number.isFinite(rawDuration)
          ? Math.min(180, Math.max(15, Math.round(rawDuration)))
          : 45;
      const coupon = input.vanityCoupon?.trim().slice(0, 64);
      const brandName = (input.productName.trim() || 'Product').slice(0, 160);
      const rawBody = JSON.stringify({
        jsonrpc: '2.0',
        id: 'zai-compile-storyboard',
        method: 'tools/call',
        params: {
          name: ZAI_COMPILE_TOOL_NAME,
          arguments: {
            offerUrlOrMeta: {
              productUrl: resolveOfferUrl(input),
              brandName,
              ...(coupon ? { vanityCoupon: coupon } : {}),
            },
            targetLocale: input.locale ?? 'en',
            durationSec,
          },
        },
      });
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signature = await signPayloadHmacSha256(this.signingSecret, `${timestamp}.${rawBody}`);

      const res = await this.dispatchPost(safeUrl.toString(), {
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
      const parsed = parseRemotePack(await res.json(), durationSec);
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
