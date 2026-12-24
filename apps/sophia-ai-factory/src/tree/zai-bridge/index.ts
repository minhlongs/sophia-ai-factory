/**
 * Public barrel for the Apache-2.0 ZAi Intelligence Bridge (`tree/zai-bridge`).
 *
 * Layer: tree/zai-bridge
 * @module tree/zai-bridge
 */

export type {
  IZAiIntelligenceProvider,
  ZAiCapabilities,
  ZAiCompiledPack,
  ZAiCompileRequest,
  ZAiEvScoreBand,
  ZAiProviderConfig,
  ZAiProviderMode,
  ZAiStoryboardSegment,
} from './zai-intelligence-types';

export { BasicLocalStrategy } from './basic-local-strategy';
export {
  DEFAULT_ZAI_MCP_TIMEOUT_MS,
  RemoteZAiMcpAdapter,
  type RemoteZAiMcpAdapterOptions,
} from './remote-zai-mcp-adapter';
export { resolveZAiIntelligenceProvider } from './resolve-zai-provider';
