/**
 * Flat ZAi Intelligence Provider resolver (no plugin registry overhead).
 *
 * Returns `RemoteZAiMcpAdapter` when both `zaiMcpEndpoint` and `zaiMcpKey`
 * are configured; otherwise returns the standalone Apache-2.0 `BasicLocalStrategy`.
 *
 * Layer: tree/zai-bridge
 * @module tree/zai-bridge/resolve-zai-provider
 */

import { BasicLocalStrategy } from './basic-local-strategy';
import { RemoteZAiMcpAdapter } from './remote-zai-mcp-adapter';
import type { IZAiIntelligenceProvider, ZAiProviderConfig } from './zai-intelligence-types';

export function resolveZAiIntelligenceProvider(
  config?: ZAiProviderConfig,
): IZAiIntelligenceProvider {
  const endpoint = config?.zaiMcpEndpoint?.trim();
  const apiKey = config?.zaiMcpKey?.trim();

  if (endpoint && apiKey) {
    return new RemoteZAiMcpAdapter({
      endpoint,
      apiKey,
      signingSecret: config?.zaiMcpSigningSecret?.trim() || undefined,
      timeoutMs: config?.timeoutMs,
    });
  }

  return new BasicLocalStrategy();
}
