/**
 * Sophia Cloud Sovereign Moat — Barrel Export
 *
 * Edge Ed25519 Capability Lease Issuer/Verifier, Replay-Proof HMAC Guard,
 * Tier & Scope-Gated `/api/mcp` Access Guard, and Live Threat/EPC Oracle.
 *
 * Layer: tree/mcp-video-agent/sovereign-moat
 * @module tree/mcp-video-agent/sovereign-moat
 */

export {
  DEFAULT_HMAC_MAX_SKEW_SEC,
  DEFAULT_SOVEREIGN_LEASE_TTL_SEC,
  MAX_SOVEREIGN_LEASE_TTL_SEC,
  SOVEREIGN_LEASE_CAPABILITIES,
  SOVEREIGN_LEASE_ISSUER,
  SOVEREIGN_LEASE_SCHEMA,
  SOVEREIGN_LEASE_TOKEN_PREFIX,
  base64UrlToBytes,
  bytesToBase64Url,
  bytesToHex,
  computeReplayProofRequestHmacHex,
  constantTimeEqualHex,
  createBoundedNonceReplayCache,
  generateSessionHmacKeyB64Url,
  generateSovereignEd25519KeyPairWebCrypto,
  issueEdgeSovereignLeaseToken,
  normalizeKeyMaterialToB64Url,
  sha256Hex,
  verifyEdgeSovereignLeaseToken,
  verifyReplayProofRequestHmac,
  type BoundedNonceReplayCache,
  type ReplayHmacErrorCode,
  type SovereignEd25519KeyPair,
  type SovereignLeaseCapability,
  type SovereignLeasePayload,
  type SovereignLeaseTier,
  type SovereignLeaseVerifyErrorCode,
  type VerifyEdgeSovereignLeaseOptions,
  type VerifyEdgeSovereignLeaseResult,
  type VerifyReplayProofRequestHmacInput,
  type VerifyReplayProofRequestHmacResult,
} from './sovereign-ed25519-edge';

export {
  MCP_PERMISSION_SCOPES,
  SOVEREIGN_UPGRADE_URL,
  evaluateSovereignMcpAccessGate,
  isSovereignTier,
  resolveRequiredLeaseCapability,
  resolveRequiredScopeForMcpTool,
  type EvaluateSovereignMcpAccessGateInput,
  type McpPermissionScope,
  type SovereignGateDenyCode,
  type SovereignGateTier,
  type SovereignHeadersInput,
  type SovereignMcpAccessGateDecision,
} from './sovereign-mcp-access-guard';

export {
  ANONYMOUS_SENTINEL_SIGNAL_TYPES,
  AnonymousSentinelSignalSchema,
  IssueSovereignLeaseInputSchema,
  SOVEREIGN_MOAT_TOOL_DESCRIPTORS,
  SOVEREIGN_MOAT_TOOL_NAMES,
  SyncSovereignOracleInputSchema,
  type AnonymousSentinelSignal,
  type AnonymousSentinelSignalType,
  type IssueSovereignLeaseInput,
  type SovereignMcpToolDescriptor,
  type SovereignMoatToolName,
  type SyncSovereignOracleInput,
} from './sovereign-oracle-schemas';

export {
  executeIssueSovereignLeaseTool,
  executeSyncSovereignOracleTool,
  type IssueSovereignLeaseContext,
  type IssuedSovereignLeaseOutput,
  type LocaleEpcHookPrior,
  type RecommendedBridgeMode,
  type SovereignThreatAdvisory,
  type SovereignThreatCategory,
  type SovereignThreatSeverity,
  type SovereignToolExecutionResult,
  type SyncSovereignOracleContext,
  type SyncSovereignOracleOutput,
} from './sovereign-threat-and-epc-oracle';
