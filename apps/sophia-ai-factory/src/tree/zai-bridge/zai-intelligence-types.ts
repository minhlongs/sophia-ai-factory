/**
 * Capability-aware ZAi Intelligence Provider boundary (Apache-2.0 OSS).
 *
 * Defines the flat provider interface shared by `BasicLocalStrategy` (offline
 * BYOC engine, zero proprietary formulas) and `RemoteZAiMcpAdapter` (thin HTTP
 * bridge to a private ZAi MCP Worker with graceful local fallback).
 *
 * Layer: tree/zai-bridge
 * @module tree/zai-bridge/zai-intelligence-types
 */

export type ZAiProviderMode = 'basic_local_oss' | 'remote_zai_blackbox_mcp';

export type ZAiEvScoreBand =
  | 'UNSCORED_LOCAL_OSS'
  | 'LOW'
  | 'MEDIUM'
  | 'HIGH'
  | 'ELITE';

export interface ZAiCapabilities {
  readonly mode: ZAiProviderMode;
  readonly maxHooks: 1 | 7;
  readonly hasEvRadar: boolean;
}

export interface ZAiCompileRequest {
  readonly productName: string;
  readonly productSummary: string;
  readonly productUrl?: string;
  readonly vanityCoupon?: string;
  readonly targetAudience?: string;
  readonly ctaLabel?: string;
  readonly locale?: 'vi' | 'en';
  readonly durationSeconds?: number;
}

export interface ZAiStoryboardSegment {
  readonly id: string;
  readonly startSec: number;
  readonly endSec: number;
  readonly visualRole: string;
  readonly narration: string;
  readonly onScreenText: string;
}

export interface ZAiCompiledPack {
  readonly providerMode: ZAiProviderMode;
  readonly aspectRatio: '9:16';
  readonly resolution: '1080x1920';
  readonly layout: 'split_screen_60_40';
  readonly totalDurationSec: number;
  readonly hookCount: number;
  readonly hooks: readonly string[];
  readonly segments: readonly ZAiStoryboardSegment[];
  readonly evScoreBand: ZAiEvScoreBand;
  readonly traceDigest?: string;
  readonly fallbackUsed: boolean;
  readonly fallbackReason?: string;
}

export interface IZAiIntelligenceProvider {
  readonly capabilities: ZAiCapabilities;
  compileStoryboard(input: ZAiCompileRequest): Promise<ZAiCompiledPack>;
}

export interface ZAiProviderConfig {
  readonly zaiMcpEndpoint?: string;
  readonly zaiMcpKey?: string;
  readonly zaiMcpSigningSecret?: string;
  readonly timeoutMs?: number;
}
