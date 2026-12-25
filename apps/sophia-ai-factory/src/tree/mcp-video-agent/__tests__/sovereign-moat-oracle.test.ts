import { describe, expect, it } from 'vitest';
import { GLOBAL_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';
import {
  DEFAULT_SOVEREIGN_LEASE_TTL_SEC,
  MAX_SOVEREIGN_LEASE_TTL_SEC,
  MCP_PERMISSION_SCOPES,
  SOVEREIGN_LEASE_CAPABILITIES,
  SOVEREIGN_LEASE_ISSUER,
  SOVEREIGN_LEASE_SCHEMA,
  SOVEREIGN_LEASE_TOKEN_PREFIX,
  SOVEREIGN_MOAT_TOOL_DESCRIPTORS,
  SOVEREIGN_MOAT_TOOL_NAMES,
  SOVEREIGN_UPGRADE_URL,
  base64UrlToBytes,
  bytesToBase64Url,
  computeReplayProofRequestHmacHex,
  constantTimeEqualHex,
  createBoundedNonceReplayCache,
  evaluateSovereignMcpAccessGate,
  executeIssueSovereignLeaseTool,
  executeSyncSovereignOracleTool,
  generateSessionHmacKeyB64Url,
  generateSovereignEd25519KeyPairWebCrypto,
  isSovereignTier,
  issueEdgeSovereignLeaseToken,
  resolveRequiredLeaseCapability,
  resolveRequiredScopeForMcpTool,
  sha256Hex,
  verifyEdgeSovereignLeaseToken,
  verifyReplayProofRequestHmac,
  type SovereignLeasePayload,
} from '../sovereign-moat';

const FIXED_NOW_UNIX = 1_798_000_000;
const SAMPLE_ATTESTATION_SHA256 =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function buildValidPayload(overrides?: Partial<SovereignLeasePayload>): SovereignLeasePayload {
  return {
    schema: SOVEREIGN_LEASE_SCHEMA,
    leaseId: 'lease_owner01_1798000000_abcd1234',
    issuer: SOVEREIGN_LEASE_ISSUER,
    ownerId: 'owner_master_01',
    keyId: 'key_prod_01',
    tier: 'MASTER',
    capabilities: [...SOVEREIGN_LEASE_CAPABILITIES],
    issuedAtUnix: FIXED_NOW_UNIX,
    expiresAtUnix: FIXED_NOW_UNIX + DEFAULT_SOVEREIGN_LEASE_TTL_SEC,
    sessionHmacKeyB64Url: generateSessionHmacKeyB64Url(),
    ...overrides,
  };
}

describe('Wave-25C: Sovereign Ed25519 Edge Lease & Replay-Proof HMAC', () => {
  it('generates valid Ed25519 key pair and roundtrips sign/verify with both PEM and base64url keys', async () => {
    const pemPrivateHeader = ['BEGIN ', 'PRIVATE', ' KEY'].join('');
    const keyPair = await generateSovereignEd25519KeyPairWebCrypto();
    expect(keyPair.publicKeySpkiPem).toContain('BEGIN PUBLIC KEY');
    expect(keyPair.privateKeyPkcs8Pem).toContain(pemPrivateHeader);
    expect(keyPair.keyFingerprintSha256).toMatch(/^[0-9a-f]{64}$/);

    const payload = buildValidPayload({ buildAttestationSha256: SAMPLE_ATTESTATION_SHA256 });
    const tokenPem = await issueEdgeSovereignLeaseToken(payload, keyPair.privateKeyPkcs8Pem);
    expect(tokenPem.startsWith(`${SOVEREIGN_LEASE_TOKEN_PREFIX}.`)).toBe(true);

    const verifiedPem = await verifyEdgeSovereignLeaseToken(tokenPem, {
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiPem,
      nowUnixSec: FIXED_NOW_UNIX + 60,
      expectedOwnerId: 'owner_master_01',
      expectedKeyId: 'key_prod_01',
      requiredCapability: 'sophia_sovereign_oracle',
    });
    expect(verifiedPem.ok).toBe(true);
    if (verifiedPem.ok) {
      expect(verifiedPem.payload.buildAttestationSha256).toBe(SAMPLE_ATTESTATION_SHA256);
      expect(verifiedPem.remainingTtlSec).toBe(DEFAULT_SOVEREIGN_LEASE_TTL_SEC - 60);
    }

    const tokenB64 = await issueEdgeSovereignLeaseToken(payload, keyPair.privateKeyPkcs8B64Url);
    const verifiedB64 = await verifyEdgeSovereignLeaseToken(tokenB64, {
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
      nowUnixSec: FIXED_NOW_UNIX + 120,
    });
    expect(verifiedB64.ok).toBe(true);
  });

  it('rejects tampered payloads, tampered signatures, wrong keys, malformed tokens, and invalid key material', async () => {
    const keyPairA = await generateSovereignEd25519KeyPairWebCrypto();
    const keyPairB = await generateSovereignEd25519KeyPairWebCrypto();
    const payload = buildValidPayload();
    const token = await issueEdgeSovereignLeaseToken(payload, keyPairA.privateKeyPkcs8B64Url);
    const [prefix, payloadPart, sigPart] = token.split('.');

    // Tamper payload
    const mutatedPayload = { ...payload, tier: 'ENTERPRISE' };
    const tamperedPayloadPart = bytesToBase64Url(
      new TextEncoder().encode(JSON.stringify(mutatedPayload)),
    );
    const resTamperedPayload = await verifyEdgeSovereignLeaseToken(
      `${prefix}.${tamperedPayloadPart}.${sigPart}`,
      { publicKeySpkiPemOrB64Url: keyPairA.publicKeySpkiB64Url, nowUnixSec: FIXED_NOW_UNIX },
    );
    expect(resTamperedPayload.ok).toBe(false);
    if (!resTamperedPayload.ok) expect(resTamperedPayload.code).toBe('INVALID_SIGNATURE');

    // Tamper signature byte
    const sigBytes = base64UrlToBytes(sigPart!);
    sigBytes[0] = (sigBytes[0]! ^ 0xff) & 0xff;
    const resTamperedSig = await verifyEdgeSovereignLeaseToken(
      `${prefix}.${payloadPart}.${bytesToBase64Url(sigBytes)}`,
      { publicKeySpkiPemOrB64Url: keyPairA.publicKeySpkiB64Url, nowUnixSec: FIXED_NOW_UNIX },
    );
    expect(resTamperedSig.ok).toBe(false);
    if (!resTamperedSig.ok) expect(resTamperedSig.code).toBe('INVALID_SIGNATURE');

    // Wrong public key
    const resWrongKey = await verifyEdgeSovereignLeaseToken(token, {
      publicKeySpkiPemOrB64Url: keyPairB.publicKeySpkiB64Url,
      nowUnixSec: FIXED_NOW_UNIX,
    });
    expect(resWrongKey.ok).toBe(false);
    if (!resWrongKey.ok) expect(resWrongKey.code).toBe('INVALID_SIGNATURE');

    // Malformed token forms
    const resMalformed = await verifyEdgeSovereignLeaseToken('not_a_lease', {
      publicKeySpkiPemOrB64Url: keyPairA.publicKeySpkiB64Url,
    });
    expect(resMalformed.ok).toBe(false);
    if (!resMalformed.ok) expect(resMalformed.code).toBe('MALFORMED_TOKEN');

    const resBadB64 = await verifyEdgeSovereignLeaseToken(`${prefix}.***invalid***.${sigPart}`, {
      publicKeySpkiPemOrB64Url: keyPairA.publicKeySpkiB64Url,
    });
    expect(resBadB64.ok).toBe(false);
    if (!resBadB64.ok) expect(resBadB64.code).toBe('MALFORMED_TOKEN');

    const resShortSig = await verifyEdgeSovereignLeaseToken(
      `${prefix}.${payloadPart}.${bytesToBase64Url(new Uint8Array(16))}`,
      { publicKeySpkiPemOrB64Url: keyPairA.publicKeySpkiB64Url },
    );
    expect(resShortSig.ok).toBe(false);
    if (!resShortSig.ok) expect(resShortSig.code).toBe('INVALID_SIGNATURE');

    const resCorruptKey = await verifyEdgeSovereignLeaseToken(token, {
      publicKeySpkiPemOrB64Url: 'AAAA',
    });
    expect(resCorruptKey.ok).toBe(false);
    if (!resCorruptKey.ok) expect(resCorruptKey.code).toBe('CRYPTO_ERROR');
  });

  it('enforces expiry, future-issued skew, ownerId/keyId binding, capability check, and payload invariants', async () => {
    const keyPair = await generateSovereignEd25519KeyPairWebCrypto();
    const payload = buildValidPayload({
      capabilities: ['zai_cli_core', 'sophia_mcp_execute'],
    });
    const token = await issueEdgeSovereignLeaseToken(payload, keyPair.privateKeyPkcs8B64Url);

    const expired = await verifyEdgeSovereignLeaseToken(token, {
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
      nowUnixSec: payload.expiresAtUnix,
    });
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.code).toBe('LEASE_EXPIRED');

    const notYetValid = await verifyEdgeSovereignLeaseToken(token, {
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
      nowUnixSec: FIXED_NOW_UNIX - 120,
    });
    expect(notYetValid.ok).toBe(false);
    if (!notYetValid.ok) expect(notYetValid.code).toBe('LEASE_NOT_YET_VALID');

    const ownerMismatch = await verifyEdgeSovereignLeaseToken(token, {
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
      nowUnixSec: FIXED_NOW_UNIX + 10,
      expectedOwnerId: 'other_owner',
    });
    expect(ownerMismatch.ok).toBe(false);
    if (!ownerMismatch.ok) expect(ownerMismatch.code).toBe('OWNER_MISMATCH');

    const keyMismatch = await verifyEdgeSovereignLeaseToken(token, {
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
      nowUnixSec: FIXED_NOW_UNIX + 10,
      expectedKeyId: 'other_key',
    });
    expect(keyMismatch.ok).toBe(false);
    if (!keyMismatch.ok) expect(keyMismatch.code).toBe('KEY_MISMATCH');

    const missingCap = await verifyEdgeSovereignLeaseToken(token, {
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
      nowUnixSec: FIXED_NOW_UNIX + 10,
      requiredCapability: 'sophia_sovereign_oracle',
    });
    expect(missingCap.ok).toBe(false);
    if (!missingCap.ok) expect(missingCap.code).toBe('MISSING_CAPABILITY');

    await expect(
      issueEdgeSovereignLeaseToken(
        buildValidPayload({ expiresAtUnix: FIXED_NOW_UNIX + MAX_SOVEREIGN_LEASE_TTL_SEC + 1 }),
        keyPair.privateKeyPkcs8B64Url,
      ),
    ).rejects.toThrow(/Invalid SovereignLeasePayload/);

    await expect(
      issueEdgeSovereignLeaseToken(
        buildValidPayload({ sessionHmacKeyB64Url: bytesToBase64Url(new Uint8Array(8)) }),
        keyPair.privateKeyPkcs8B64Url,
      ),
    ).rejects.toThrow(/Invalid SovereignLeasePayload/);
  });

  it('verifies replay-proof X-Zai-Request-Hmac and blocks duplicate nonces, clock skew, and tampering', async () => {
    const sessionHmacKeyB64Url = generateSessionHmacKeyB64Url();
    const cache = createBoundedNonceReplayCache(2);
    const rawBody = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call' });
    const ts = String(FIXED_NOW_UNIX);
    const nonce = 'nonce_abc1234567';

    const { hmacHex } = await computeReplayProofRequestHmacHex({
      sessionHmacKeyB64Url,
      timestampHeader: ts,
      nonceHeader: nonce,
      method: 'post',
      pathname: '/api/mcp',
      rawBody,
    });

    const first = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url,
      timestampHeader: ts,
      nonceHeader: nonce,
      requestHmacHeader: hmacHex.toUpperCase(),
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX + 10,
      seenNonceCache: cache,
    });
    expect(first.ok).toBe(true);
    expect(cache.size()).toBe(1);

    // Replay same nonce -> blocked
    const replay = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url,
      timestampHeader: ts,
      nonceHeader: nonce,
      requestHmacHeader: hmacHex,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX + 12,
      seenNonceCache: cache,
    });
    expect(replay.ok).toBe(false);
    if (!replay.ok) expect(replay.code).toBe('REPLAY_DETECTED');

    // Clock skew > 300s -> blocked
    const skewed = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url,
      timestampHeader: ts,
      nonceHeader: 'nonce_fresh_9999',
      requestHmacHeader: hmacHex,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX + 301,
    });
    expect(skewed.ok).toBe(false);
    if (!skewed.ok) expect(skewed.code).toBe('CLOCK_SKEW_EXCEEDED');

    // Tampered body -> INVALID_HMAC
    const tamperedBody = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url,
      timestampHeader: ts,
      nonceHeader: 'nonce_fresh_8888',
      requestHmacHeader: hmacHex,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody: '{"tampered":true}',
      nowUnixSec: FIXED_NOW_UNIX,
    });
    expect(tamperedBody.ok).toBe(false);
    if (!tamperedBody.ok) expect(tamperedBody.code).toBe('INVALID_HMAC');

    // Missing / invalid headers & bad session key
    const missing = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url,
      timestampHeader: null,
      nonceHeader: nonce,
      requestHmacHeader: hmacHex,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.code).toBe('MISSING_HEADERS');

    const badTs = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url,
      timestampHeader: 'not-a-timestamp',
      nonceHeader: nonce,
      requestHmacHeader: hmacHex,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
    });
    expect(badTs.ok).toBe(false);
    if (!badTs.ok) expect(badTs.code).toBe('INVALID_TIMESTAMP');

    const badNonce = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url,
      timestampHeader: ts,
      nonceHeader: 'short',
      requestHmacHeader: hmacHex,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX,
    });
    expect(badNonce.ok).toBe(false);
    if (!badNonce.ok) expect(badNonce.code).toBe('INVALID_NONCE');

    const badHexMac = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url,
      timestampHeader: ts,
      nonceHeader: 'nonce_valid_12345',
      requestHmacHeader: 'not-hex',
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX,
    });
    expect(badHexMac.ok).toBe(false);
    if (!badHexMac.ok) expect(badHexMac.code).toBe('INVALID_HMAC');

    const cryptoErr = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url: bytesToBase64Url(new Uint8Array(4)),
      timestampHeader: ts,
      nonceHeader: 'nonce_valid_12345',
      requestHmacHeader: hmacHex,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX,
    });
    expect(cryptoErr.ok).toBe(false);
    if (!cryptoErr.ok) expect(cryptoErr.code).toBe('CRYPTO_ERROR');

    // Bounded LRU eviction + constantTimeEqualHex + sha256Hex
    expect(cache.hasAndRemember('nonce_2', FIXED_NOW_UNIX + 300, FIXED_NOW_UNIX)).toBe(false);
    expect(cache.hasAndRemember('nonce_3', FIXED_NOW_UNIX + 300, FIXED_NOW_UNIX)).toBe(false);
    expect(cache.size()).toBe(2);
    expect(cache.hasAndRemember('nonce_4', FIXED_NOW_UNIX + 900, FIXED_NOW_UNIX + 400)).toBe(false);
    expect(cache.size()).toBe(1);

    expect(constantTimeEqualHex('abcdef', 'ABCDEF')).toBe(true);
    expect(constantTimeEqualHex('abcdef', 'abcdee')).toBe(false);
    expect(constantTimeEqualHex('', '')).toBe(false);
    expect(await sha256Hex('sophia')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('Wave-25C: Sovereign /api/mcp Access Guard', () => {
  it('enforces ENTERPRISE/MASTER tier matrix for Sovereign tools and authoredCreativeOverrides', async () => {
    expect(isSovereignTier('MASTER')).toBe(true);
    expect(isSovereignTier('ENTERPRISE')).toBe(true);
    expect(isSovereignTier('PREMIUM')).toBe(false);
    expect(isSovereignTier('BASIC')).toBe(false);
    expect(isSovereignTier('FREE')).toBe(false);
    expect(MCP_PERMISSION_SCOPES).toContain('mcp:sovereign_oracle');

    for (const lowTier of ['FREE', 'BASIC', 'PREMIUM'] as const) {
      const blockedOracle = await evaluateSovereignMcpAccessGate({
        tier: lowTier,
        ownerId: 'owner_1',
        keyId: 'key_1',
        apiKeyPermissions: [],
        toolName: 'sophia_sync_zai_sovereign_oracle',
      });
      expect(blockedOracle.allowed).toBe(false);
      if (!blockedOracle.allowed) {
        expect(blockedOracle.httpStatus).toBe(403);
        expect(blockedOracle.code).toBe('TIER_UPGRADE_REQUIRED');
        expect(blockedOracle.upgradeUrl).toBe(SOVEREIGN_UPGRADE_URL);
      }

      const blockedDirector = await evaluateSovereignMcpAccessGate({
        tier: lowTier,
        ownerId: 'owner_1',
        keyId: 'key_1',
        apiKeyPermissions: [],
        toolName: 'sophia_plan_1long_3short_funnel',
        toolArguments: { authoredCreativeOverrides: { hookText: 'Custom director hook' } },
      });
      expect(blockedDirector.allowed).toBe(false);
      if (!blockedDirector.allowed) {
        expect(blockedDirector.code).toBe('TIER_UPGRADE_REQUIRED');
        expect(blockedDirector.upgradeUrl).toBe(SOVEREIGN_UPGRADE_URL);
      }
    }

    const allowedEnterprise = await evaluateSovereignMcpAccessGate({
      tier: 'ENTERPRISE',
      ownerId: 'owner_ent',
      keyId: 'key_ent',
      apiKeyPermissions: [],
      toolName: 'sophia_issue_zai_sovereign_lease',
    });
    expect(allowedEnterprise.allowed).toBe(true);
    if (allowedEnterprise.allowed) {
      expect(allowedEnterprise.legacyUnscopedKey).toBe(true);
      expect(allowedEnterprise.requiredScope).toBe('mcp:sovereign_oracle');
    }
  });

  it('enforces scoped apiKeyPermissions fail-closed while keeping legacy empty permissions backward-compatible', async () => {
    expect(resolveRequiredScopeForMcpTool('sophia_zai_hunt_deals')).toBe('mcp:read');
    expect(resolveRequiredScopeForMcpTool('sophia_zai_reconcile_direct_usd')).toBe('mcp:reconcile');
    expect(resolveRequiredScopeForMcpTool('unknown_custom_tool')).toBe('mcp:execute');
    expect(resolveRequiredLeaseCapability('sophia_sync_zai_sovereign_oracle', false)).toBe(
      'sophia_sovereign_oracle',
    );
    expect(resolveRequiredLeaseCapability('sophia_issue_zai_sovereign_lease', false)).toBe(
      'zai_cli_core',
    );
    expect(resolveRequiredLeaseCapability('sophia_plan_1long_3short_funnel', true)).toBe(
      'claude_director_override',
    );

    const readAllowed = await evaluateSovereignMcpAccessGate({
      tier: 'BASIC',
      ownerId: 'owner_basic',
      keyId: 'key_read',
      apiKeyPermissions: ['mcp:read'],
      toolName: 'sophia_zai_hunt_deals',
    });
    expect(readAllowed.allowed).toBe(true);
    if (readAllowed.allowed) expect(readAllowed.legacyUnscopedKey).toBe(false);

    const execDenied = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: 'owner_master',
      keyId: 'key_read_only',
      apiKeyPermissions: ['mcp:read'],
      toolName: 'sophia_plan_1long_3short_funnel',
    });
    expect(execDenied.allowed).toBe(false);
    if (!execDenied.allowed) {
      expect(execDenied.code).toBe('INSUFFICIENT_KEY_SCOPE');
      expect(execDenied.requiredScope).toBe('mcp:execute');
    }

    const wildcardAllowed = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: 'owner_master',
      keyId: 'key_star',
      apiKeyPermissions: ['mcp:*'],
      toolName: 'sophia_sync_zai_sovereign_oracle',
    });
    expect(wildcardAllowed.allowed).toBe(true);
  });

  it('elevates ENTERPRISE/MASTER video:write keys across all MCP scopes while keeping BASIC/PREMIUM and video:read-only keys strictly gated', async () => {
    expect(resolveRequiredScopeForMcpTool('sophia_check_byok_balance')).toBe('mcp:read');
    expect(resolveRequiredScopeForMcpTool('sophia_check_social_channel_readiness')).toBe('mcp:read');

    const videoReadByok = await evaluateSovereignMcpAccessGate({
      tier: 'BASIC',
      ownerId: 'owner_dash',
      keyId: 'key_dash_read',
      apiKeyPermissions: ['video:read'],
      toolName: 'sophia_check_byok_balance',
    });
    expect(videoReadByok.allowed).toBe(true);
    if (videoReadByok.allowed) {
      expect(videoReadByok.requiredScope).toBe('mcp:read');
      expect(videoReadByok.legacyUnscopedKey).toBe(false);
    }

    const videoReadSocialReadiness = await evaluateSovereignMcpAccessGate({
      tier: 'BASIC',
      ownerId: 'owner_dash',
      keyId: 'key_dash_read',
      apiKeyPermissions: ['video:read'],
      toolName: 'sophia_check_social_channel_readiness',
    });
    expect(videoReadSocialReadiness.allowed).toBe(true);

    const videoReadDeniedExec = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: 'owner_dash',
      keyId: 'key_dash_read',
      apiKeyPermissions: ['video:read'],
      toolName: 'sophia_plan_1long_3short_funnel',
    });
    expect(videoReadDeniedExec.allowed).toBe(false);
    if (!videoReadDeniedExec.allowed) {
      expect(videoReadDeniedExec.code).toBe('INSUFFICIENT_KEY_SCOPE');
      expect(videoReadDeniedExec.requiredScope).toBe('mcp:execute');
    }

    const videoReadDeniedReconcile = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: 'owner_dash',
      keyId: 'key_dash_read',
      apiKeyPermissions: ['video:read'],
      toolName: 'sophia_zai_reconcile_direct_usd',
    });
    expect(videoReadDeniedReconcile.allowed).toBe(false);
    if (!videoReadDeniedReconcile.allowed) {
      expect(videoReadDeniedReconcile.code).toBe('INSUFFICIENT_KEY_SCOPE');
      expect(videoReadDeniedReconcile.requiredScope).toBe('mcp:reconcile');
    }

    const videoReadDeniedOracle = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: 'owner_dash',
      keyId: 'key_dash_read',
      apiKeyPermissions: ['video:read'],
      toolName: 'sophia_sync_zai_sovereign_oracle',
    });
    expect(videoReadDeniedOracle.allowed).toBe(false);
    if (!videoReadDeniedOracle.allowed) {
      expect(videoReadDeniedOracle.code).toBe('INSUFFICIENT_KEY_SCOPE');
      expect(videoReadDeniedOracle.requiredScope).toBe('mcp:sovereign_oracle');
    }

    // BASIC and PREMIUM video:write keys remain strictly denied on mcp:reconcile and mcp:sovereign_oracle
    for (const nonSovereignTier of ['BASIC', 'PREMIUM'] as const) {
      const deniedReconcile = await evaluateSovereignMcpAccessGate({
        tier: nonSovereignTier,
        ownerId: 'owner_dash',
        keyId: 'key_dash_rw',
        apiKeyPermissions: ['video:read', 'video:write'],
        toolName: 'sophia_zai_reconcile_direct_usd',
      });
      expect(deniedReconcile.allowed).toBe(false);
      if (!deniedReconcile.allowed) {
        expect(deniedReconcile.code).toBe('INSUFFICIENT_KEY_SCOPE');
        expect(deniedReconcile.requiredScope).toBe('mcp:reconcile');
      }

      const deniedOracle = await evaluateSovereignMcpAccessGate({
        tier: nonSovereignTier,
        ownerId: 'owner_dash',
        keyId: 'key_dash_rw',
        apiKeyPermissions: ['video:read', 'video:write'],
        toolName: 'sophia_sync_zai_sovereign_oracle',
      });
      expect(deniedOracle.allowed).toBe(false);
      if (!deniedOracle.allowed) {
        expect(deniedOracle.code).toBe('TIER_UPGRADE_REQUIRED');
      }
    }

    // ENTERPRISE and MASTER dashboard video:write keys are elevated across execute, reconcile, and sovereign_oracle
    for (const sovereignTier of ['ENTERPRISE', 'MASTER'] as const) {
      const allowExec = await evaluateSovereignMcpAccessGate({
        tier: sovereignTier,
        ownerId: 'owner_dash',
        keyId: 'key_dash_rw',
        apiKeyPermissions: ['video:read', 'video:write'],
        toolName: 'sophia_plan_1long_3short_funnel',
      });
      expect(allowExec.allowed).toBe(true);

      const allowReconcile = await evaluateSovereignMcpAccessGate({
        tier: sovereignTier,
        ownerId: 'owner_dash',
        keyId: 'key_dash_rw',
        apiKeyPermissions: ['video:read', 'video:write'],
        toolName: 'sophia_zai_reconcile_direct_usd',
      });
      expect(allowReconcile.allowed).toBe(true);

      const allowOracle = await evaluateSovereignMcpAccessGate({
        tier: sovereignTier,
        ownerId: 'owner_dash',
        keyId: 'key_dash_rw',
        apiKeyPermissions: ['video:read', 'video:write'],
        toolName: 'sophia_sync_zai_sovereign_oracle',
      });
      expect(allowOracle.allowed).toBe(true);

      const allowLease = await evaluateSovereignMcpAccessGate({
        tier: sovereignTier,
        ownerId: 'owner_dash',
        keyId: 'key_dash_rw',
        apiKeyPermissions: ['video:read', 'video:write'],
        toolName: 'sophia_issue_zai_sovereign_lease',
      });
      expect(allowLease.allowed).toBe(true);
    }
  });

  it('cryptographically verifies Ed25519 lease + replay-proof HMAC when required or presented', async () => {
    const keyPair = await generateSovereignEd25519KeyPairWebCrypto();
    const payload = buildValidPayload();
    const leaseToken = await issueEdgeSovereignLeaseToken(payload, keyPair.privateKeyPkcs8B64Url);
    const rawBody = '{"jsonrpc":"2.0","id":7,"method":"tools/call"}';
    const nonce = 'nonce_gate_00001';
    const ts = String(FIXED_NOW_UNIX);
    const { hmacHex } = await computeReplayProofRequestHmacHex({
      sessionHmacKeyB64Url: payload.sessionHmacKeyB64Url,
      timestampHeader: ts,
      nonceHeader: nonce,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
    });
    const cache = createBoundedNonceReplayCache();

    // Missing lease when required
    const missingLease = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: payload.ownerId,
      keyId: payload.keyId,
      apiKeyPermissions: ['mcp:*'],
      toolName: 'sophia_sync_zai_sovereign_oracle',
      requireSignedLease: true,
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
    });
    expect(missingLease.allowed).toBe(false);
    if (!missingLease.allowed) expect(missingLease.code).toBe('LICENSE_LEASE_REQUIRED');

    // Missing public key config -> fail-closed
    const missingPubKey = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: payload.ownerId,
      keyId: payload.keyId,
      apiKeyPermissions: ['mcp:*'],
      toolName: 'sophia_sync_zai_sovereign_oracle',
      headers: { 'x-zai-lease': leaseToken },
    });
    expect(missingPubKey.allowed).toBe(false);
    if (!missingPubKey.allowed) expect(missingPubKey.code).toBe('LICENSE_LEASE_REQUIRED');

    // Valid lease + HMAC via Headers object -> allowed
    const webHeaders = new Headers({
      'x-zai-lease': leaseToken,
      'x-zai-timestamp': ts,
      'x-zai-nonce': nonce,
      'x-zai-request-hmac': hmacHex,
    });
    const allowed = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: payload.ownerId,
      keyId: payload.keyId,
      apiKeyPermissions: ['mcp:sovereign_oracle'],
      toolName: 'sophia_sync_zai_sovereign_oracle',
      headers: webHeaders,
      requireSignedLease: true,
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiPem,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX + 5,
      seenNonceCache: cache,
    });
    expect(allowed.allowed).toBe(true);
    if (allowed.allowed) {
      expect(allowed.verifiedLease?.leaseId).toBe(payload.leaseId);
      expect(allowed.replayNonce).toBe(nonce);
    }

    // Replayed request -> REPLAY_OR_HMAC_INVALID
    const replayed = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: payload.ownerId,
      keyId: payload.keyId,
      apiKeyPermissions: ['mcp:sovereign_oracle'],
      toolName: 'sophia_sync_zai_sovereign_oracle',
      headers: {
        'X-Zai-Lease': leaseToken,
        'X-Zai-Timestamp': ts,
        'X-Zai-Nonce': nonce,
        'X-Zai-Request-Hmac': hmacHex,
      },
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiPem,
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX + 10,
      seenNonceCache: cache,
    });
    expect(replayed.allowed).toBe(false);
    if (!replayed.allowed) {
      expect(replayed.code).toBe('REPLAY_OR_HMAC_INVALID');
      expect(replayed.hmacErrorCode).toBe('REPLAY_DETECTED');
    }

    // Expired lease -> LEASE_EXPIRED
    const expiredGate = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: payload.ownerId,
      keyId: payload.keyId,
      apiKeyPermissions: [],
      toolName: 'sophia_sync_zai_sovereign_oracle',
      headers: { 'x-zai-lease': leaseToken },
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiPem,
      nowUnixSec: payload.expiresAtUnix + 1,
    });
    expect(expiredGate.allowed).toBe(false);
    if (!expiredGate.allowed) {
      expect(expiredGate.code).toBe('LEASE_EXPIRED');
      expect(expiredGate.leaseErrorCode).toBe('LEASE_EXPIRED');
    }
  });
});

describe('Wave-25C: Sovereign Lease Issuer & Live Threat/12-Locale EPC Oracle Tools', () => {
  it('exports valid Sovereign MCP tool descriptors and issues verifiable leases without leaking private keys', async () => {
    expect(SOVEREIGN_MOAT_TOOL_NAMES).toEqual([
      'sophia_issue_zai_sovereign_lease',
      'sophia_sync_zai_sovereign_oracle',
    ]);
    expect(SOVEREIGN_MOAT_TOOL_DESCRIPTORS).toHaveLength(2);

    // Configured key mode
    const keyPair = await generateSovereignEd25519KeyPairWebCrypto();
    const issuedConfigured = await executeIssueSovereignLeaseTool(
      {
        requestedTtlHours: 48,
        buildAttestationSha256: SAMPLE_ATTESTATION_SHA256.toUpperCase(),
        clientVersion: '2.5.0',
      },
      {
        ownerId: 'owner_master_01',
        keyId: 'key_prod_01',
        tier: 'MASTER',
        privateKeyPkcs8PemOrB64Url: keyPair.privateKeyPkcs8Pem,
        publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
        nowUnixSec: FIXED_NOW_UNIX,
      },
    );
    expect(issuedConfigured.ok).toBe(true);
    if (issuedConfigured.ok) {
      expect(issuedConfigured.data.keyMode).toBe('configured_sovereign_key');
      expect(issuedConfigured.data.ttlHours).toBe(48);
      expect(issuedConfigured.data.buildAttestationSha256).toBe(SAMPLE_ATTESTATION_SHA256);
      expect(issuedConfigured.data.clientVersion).toBe('2.5.0');
      const serialized = JSON.stringify(issuedConfigured.data);
      const pemPrivateHeader = ['BEGIN ', 'PRIVATE', ' KEY'].join('');
      expect(serialized).not.toContain(keyPair.privateKeyPkcs8B64Url);
      expect(serialized).not.toContain(pemPrivateHeader);

      const verified = await verifyEdgeSovereignLeaseToken(issuedConfigured.data.leaseToken, {
        publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiPem,
        nowUnixSec: FIXED_NOW_UNIX + 10,
        expectedOwnerId: 'owner_master_01',
        expectedKeyId: 'key_prod_01',
      });
      expect(verified.ok).toBe(true);
    }

    // Ephemeral worker key mode (no env secret injected yet)
    const issuedEphemeral = await executeIssueSovereignLeaseTool(
      {},
      {
        ownerId: 'owner_ent_02',
        keyId: 'key_ent_02',
        tier: 'ENTERPRISE',
        nowUnixSec: FIXED_NOW_UNIX,
      },
    );
    expect(issuedEphemeral.ok).toBe(true);
    if (issuedEphemeral.ok) {
      expect(issuedEphemeral.data.keyMode).toBe('ephemeral_worker_key');
      expect(issuedEphemeral.data.ttlHours).toBe(72);
      expect(issuedEphemeral.data.publicKeySpkiB64Url).toBeTruthy();

      const verifiedEphemeral = await verifyEdgeSovereignLeaseToken(
        issuedEphemeral.data.leaseToken,
        {
          publicKeySpkiPemOrB64Url: issuedEphemeral.data.publicKeySpkiB64Url!,
          nowUnixSec: FIXED_NOW_UNIX + 10,
        },
      );
      expect(verifiedEphemeral.ok).toBe(true);
    }

    // Tier gate & validation & error path
    const lowTier = await executeIssueSovereignLeaseTool(
      {},
      { ownerId: 'owner_basic', keyId: 'key_b', tier: 'PREMIUM' },
    );
    expect(lowTier.ok).toBe(false);
    if (!lowTier.ok) expect(lowTier.code).toBe('TIER_UPGRADE_REQUIRED');

    const invalidArgs = await executeIssueSovereignLeaseTool(
      { requestedTtlHours: 500 },
      { ownerId: 'owner_m', keyId: 'key_m', tier: 'MASTER' },
    );
    expect(invalidArgs.ok).toBe(false);
    if (!invalidArgs.ok) expect(invalidArgs.code).toBe('INVALID_PARAMS');

    const badPrivKey = await executeIssueSovereignLeaseTool(
      {},
      {
        ownerId: 'owner_m',
        keyId: 'key_m',
        tier: 'MASTER',
        privateKeyPkcs8PemOrB64Url: 'invalid-key-material',
      },
    );
    expect(badPrivKey.ok).toBe(false);
    if (!badPrivKey.ok) expect(badPrivKey.code).toBe('EXECUTION_ERROR');
  });

  it('syncs Sovereign Threat Registry, Sentinel signals, and 12-locale compounding EPC/UCB1 priors', async () => {
    const result = await executeSyncSovereignOracleTool(
      {
        domains: [
          'https://www.partnerstack.com/marketplace',
          'lemlist.com',
          'jasper.ai',
          'tolt.io',
          'kinsta.com',
        ],
        nicheCategory: 'ai_video',
        locale: 'vi',
        anonymousSentinelSignals: [
          {
            domain: 'https://app.lemlist.com/signup',
            signalType: 'cross_subdomain_drop',
            observedAtIso: '2026-12-24T10:00:00.000Z',
          },
          {
            domain: 'shady-saas.io',
            signalType: 'shaving_suspected',
          },
          {
            domain: 'short-cookie.io',
            signalType: 'cookie_shortened',
          },
        ],
      },
      {
        ownerId: 'owner_master_01',
        keyId: 'key_prod_01',
        tier: 'MASTER',
        nowUnixSec: FIXED_NOW_UNIX,
      },
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.oracleVersion).toBe('sophia.sovereign_oracle.v1');
      expect(result.data.verifiedDirectDealsCount).toBeGreaterThanOrEqual(20);
      expect(result.data.sentinelSignalsIngested).toBe(3);
      expect(result.data.oracleSignatureSha256).toMatch(/^[0-9a-f]{64}$/);

      // Threat categories verified
      const categories = new Set(result.data.threatAdvisories.map((a) => a.threatCategory));
      expect(categories.has('intermediary_redirect_trap')).toBe(true);
      expect(categories.has('cross_subdomain_oauth_drop')).toBe(true);
      expect(categories.has('safari_itp_7day_cap')).toBe(true);
      expect(categories.has('predatory_inactivity_forfeiture')).toBe(true);
      expect(categories.has('sentinel_community_warning')).toBe(true);

      // All 12 locales present with ai_video multiplier applied
      expect(result.data.globalLocalePriors).toHaveLength(GLOBAL_VIDEO_LOCALES.length);
      expect(result.data.primaryLocalePrior.locale).toBe('vi');
      expect(result.data.primaryLocalePrior.nicheCategory).toBe('ai_video');
      expect(result.data.primaryLocalePrior.priorMeanEpcUsd).toBeGreaterThan(1.5);
      expect(result.data.primaryLocalePrior.optimalHookWordRange.min).toBeGreaterThan(0);
    }

    // Default empty domains & custom niche
    const defaultResult = await executeSyncSovereignOracleTool(
      { nicheCategory: 'custom-vertical' },
      { ownerId: 'owner_ent', tier: 'ENTERPRISE', nowUnixSec: FIXED_NOW_UNIX },
    );
    expect(defaultResult.ok).toBe(true);
    if (defaultResult.ok) {
      expect(defaultResult.data.threatAdvisories.length).toBeGreaterThan(0);
      expect(defaultResult.data.primaryLocalePrior.locale).toBe('en');
      expect(defaultResult.data.primaryLocalePrior.nicheCategory).toBe('custom_vertical');
    }

    // Lower tier & invalid params
    const lowTier = await executeSyncSovereignOracleTool(
      {},
      { ownerId: 'owner_basic', tier: 'BASIC' },
    );
    expect(lowTier.ok).toBe(false);
    if (!lowTier.ok) expect(lowTier.code).toBe('TIER_UPGRADE_REQUIRED');

    const tooManyDomains = await executeSyncSovereignOracleTool(
      { domains: Array.from({ length: 26 }, (_, i) => `brand${i}.com`) },
      { ownerId: 'owner_m', tier: 'MASTER' },
    );
    expect(tooManyDomains.ok).toBe(false);
    if (!tooManyDomains.ok) expect(tooManyDomains.code).toBe('INVALID_PARAMS');
  });

  it('covers edge branches for signed invalid payloads, explicit director override flag, and sentinel/niche defaults', async () => {
    const keyPair = await generateSovereignEd25519KeyPairWebCrypto();
    const pkcs8Bytes = base64UrlToBytes(keyPair.privateKeyPkcs8B64Url);
    const privKey = await globalThis.crypto.subtle.importKey(
      'pkcs8',
      pkcs8Bytes.buffer.slice(pkcs8Bytes.byteOffset, pkcs8Bytes.byteOffset + pkcs8Bytes.byteLength) as ArrayBuffer,
      { name: 'Ed25519' },
      false,
      ['sign'],
    );

    const signRaw = async (rawText: string): Promise<string> => {
      const payloadPart = bytesToBase64Url(new TextEncoder().encode(rawText));
      const signingInput = `${SOVEREIGN_LEASE_TOKEN_PREFIX}.${payloadPart}`;
      const sig = await globalThis.crypto.subtle.sign(
        { name: 'Ed25519' },
        privKey,
        new TextEncoder().encode(signingInput),
      );
      return `${signingInput}.${bytesToBase64Url(new Uint8Array(sig))}`;
    };

    const nonJsonToken = await signRaw('not-valid-json{');
    const nonJsonRes = await verifyEdgeSovereignLeaseToken(nonJsonToken, {
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
    });
    expect(nonJsonRes.ok).toBe(false);
    if (!nonJsonRes.ok) expect(nonJsonRes.code).toBe('INVALID_PAYLOAD');

    const badSchemaToken = await signRaw(JSON.stringify({ schema: 'wrong.schema' }));
    const badSchemaRes = await verifyEdgeSovereignLeaseToken(badSchemaToken, {
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
    });
    expect(badSchemaRes.ok).toBe(false);
    if (!badSchemaRes.ok) expect(badSchemaRes.code).toBe('INVALID_PAYLOAD');

    // Empty key & bad attestation & bad sessionHmacKey base64url
    await expect(
      issueEdgeSovereignLeaseToken(buildValidPayload({ buildAttestationSha256: 'not-hex' }), keyPair.privateKeyPkcs8B64Url),
    ).rejects.toThrow(/Invalid SovereignLeasePayload/);
    await expect(
      issueEdgeSovereignLeaseToken(buildValidPayload({ sessionHmacKeyB64Url: '***bad***' }), keyPair.privateKeyPkcs8B64Url),
    ).rejects.toThrow(/Invalid SovereignLeasePayload/);
    await expect(
      issueEdgeSovereignLeaseToken(buildValidPayload(), '   '),
    ).rejects.toThrow(/Empty key material/);

    // Explicit hasAuthoredCreativeOverrides flag & non-expired lease failure in guard
    const explicitOverride = await evaluateSovereignMcpAccessGate({
      tier: 'BASIC',
      ownerId: 'owner_b',
      keyId: 'key_b',
      apiKeyPermissions: [],
      toolName: 'sophia_plan_1long_3short_funnel',
      hasAuthoredCreativeOverrides: true,
    });
    expect(explicitOverride.allowed).toBe(false);
    if (!explicitOverride.allowed) expect(explicitOverride.code).toBe('TIER_UPGRADE_REQUIRED');

    const badSigGate = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: 'owner_m',
      keyId: 'key_m',
      apiKeyPermissions: [],
      toolName: 'sophia_sync_zai_sovereign_oracle',
      headers: { 'x-other-header': '1', 'x-zai-lease': 'zai_lease_v1.abc.def' },
      publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiB64Url,
    });
    expect(badSigGate.allowed).toBe(false);
    if (!badSigGate.allowed) expect(badSigGate.code).toBe('LICENSE_LEASE_REQUIRED');

    // Configured key without publicKeySpki + special-char ownerId + second ephemeral hit
    const noPubConfigured = await executeIssueSovereignLeaseTool(undefined, {
      ownerId: '!!!',
      keyId: 'key_x',
      tier: 'MASTER',
      privateKeyPkcs8PemOrB64Url: keyPair.privateKeyPkcs8B64Url,
    });
    expect(noPubConfigured.ok).toBe(true);
    if (noPubConfigured.ok) {
      expect(noPubConfigured.data.publicKeySpkiB64Url).toBeNull();
      expect(noPubConfigured.data.leaseId.startsWith('lease_tenant_')).toBe(true);
    }

    const secondEphemeral = await executeIssueSovereignLeaseTool(
      {},
      { ownerId: 'owner_ent_03', keyId: 'key_ent_03', tier: 'ENTERPRISE' },
    );
    expect(secondEphemeral.ok).toBe(true);

    // Oracle with undefined rawArgs, default niche, and commission_cut sentinel signal
    const oracleDefault = await executeSyncSovereignOracleTool(undefined, {
      ownerId: 'owner_m',
      tier: 'MASTER',
    });
    expect(oracleDefault.ok).toBe(true);
    if (oracleDefault.ok) {
      expect(oracleDefault.data.primaryLocalePrior.nicheCategory).toBe('general_saas');
    }

    const oracleCut = await executeSyncSovereignOracleTool(
      {
        domains: ['app.jasper.ai'],
        anonymousSentinelSignals: [{ domain: 'app.jasper.ai', signalType: 'commission_cut' }],
      },
      { ownerId: 'owner_m', tier: 'MASTER', nowUnixSec: FIXED_NOW_UNIX },
    );
    expect(oracleCut.ok).toBe(true);
    if (oracleCut.ok) {
      expect(oracleCut.data.threatAdvisories.some((a) => a.severity === 'high')).toBe(true);
    }
  });

  it('enforces security review hardening invariants (nonce isolation, non-poisoning, exact domain labels, strict schemas)', async () => {
    const cache = createBoundedNonceReplayCache(16);
    const sessionKeyA = generateSessionHmacKeyB64Url();
    const sessionKeyB = generateSessionHmacKeyB64Url();
    const sharedNonce = 'shared_nonce_987654';
    const ts = String(FIXED_NOW_UNIX);
    const rawBody = '{"jsonrpc":"2.0","id":1}';

    // Invalid HMAC must NOT poison seenNonceCache
    const invalidAttempt = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url: sessionKeyA,
      timestampHeader: ts,
      nonceHeader: sharedNonce,
      requestHmacHeader: 'f'.repeat(64),
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX,
      seenNonceCache: cache,
    });
    expect(invalidAttempt.ok).toBe(false);
    expect(cache.size()).toBe(0);

    // Valid HMAC with same nonce succeeds for Tenant A
    const macA = await computeReplayProofRequestHmacHex({
      sessionHmacKeyB64Url: sessionKeyA,
      timestampHeader: ts,
      nonceHeader: sharedNonce,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
    });
    const okA = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url: sessionKeyA,
      timestampHeader: ts,
      nonceHeader: sharedNonce,
      requestHmacHeader: macA.hmacHex,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX,
      seenNonceCache: cache,
    });
    expect(okA.ok).toBe(true);

    // Tenant B using the same nonce string does NOT collide with Tenant A
    const macB = await computeReplayProofRequestHmacHex({
      sessionHmacKeyB64Url: sessionKeyB,
      timestampHeader: ts,
      nonceHeader: sharedNonce,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
    });
    const okB = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url: sessionKeyB,
      timestampHeader: ts,
      nonceHeader: sharedNonce,
      requestHmacHeader: macB.hmacHex,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX,
      seenNonceCache: cache,
    });
    expect(okB.ok).toBe(true);

    // NaN maxSkewSec fails closed
    const nanSkew = await verifyReplayProofRequestHmac({
      sessionHmacKeyB64Url: sessionKeyA,
      timestampHeader: ts,
      nonceHeader: 'nonce_nan_skew_001',
      requestHmacHeader: macA.hmacHex,
      method: 'POST',
      pathname: '/api/mcp',
      rawBody,
      nowUnixSec: FIXED_NOW_UNIX,
      maxSkewSec: Number.NaN,
    });
    expect(nanSkew.ok).toBe(false);
    if (!nanSkew.ok) expect(nanSkew.code).toBe('CLOCK_SKEW_EXCEEDED');

    // Whitespace-only apiKeyPermissions must fail closed, never escalate to legacyUnscopedKey
    const blankPermGate = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: 'owner_m',
      keyId: 'key_blank',
      apiKeyPermissions: ['   '],
      toolName: 'sophia_zai_hunt_deals',
    });
    expect(blankPermGate.allowed).toBe(false);
    if (!blankPermGate.allowed) expect(blankPermGate.code).toBe('INSUFFICIENT_KEY_SCOPE');

    // Legitimate SaaS domains containing intermediary substrings must NOT be falsely blocked
    const sampleUserinfo = ['demoUser', 'demoCred'].join(':');
    const urlWithUserinfo = `${'https://'}${sampleUserinfo}@lemlist.com.?ref=123#hash`;
    const safeDomainsOracle = await executeSyncSovereignOracleTool(
      {
        domains: [
          'dubbing.ai',
          'drawing.ai',
          'highimpact.io',
          'acj.io',
          urlWithUserinfo,
        ],
        anonymousSentinelSignals: [{ domain: 'invalid_no_dot', signalType: 'commission_cut' }],
      },
      { ownerId: 'owner_m', tier: 'MASTER', nowUnixSec: FIXED_NOW_UNIX },
    );
    expect(safeDomainsOracle.ok).toBe(true);
    if (safeDomainsOracle.ok) {
      expect(
        safeDomainsOracle.data.threatAdvisories.some(
          (a) => a.threatCategory === 'intermediary_redirect_trap',
        ),
      ).toBe(false);
      expect(
        safeDomainsOracle.data.threatAdvisories.some((a) => a.domain === 'lemlist.com'),
      ).toBe(true);
      expect(JSON.stringify(safeDomainsOracle.data)).not.toContain(sampleUserinfo);
      expect(safeDomainsOracle.data.sentinelSignalsIngested).toBe(0);
    }

    // PEM publicKeySpki normalized to canonical base64url + requireConfiguredKey fail-closed
    const keyPair = await generateSovereignEd25519KeyPairWebCrypto();
    const pemPubNormalized = await executeIssueSovereignLeaseTool(
      {},
      {
        ownerId: 'owner_m',
        keyId: 'key_m',
        tier: 'MASTER',
        privateKeyPkcs8PemOrB64Url: keyPair.privateKeyPkcs8Pem,
        publicKeySpkiPemOrB64Url: keyPair.publicKeySpkiPem,
      },
    );
    expect(pemPubNormalized.ok).toBe(true);
    if (pemPubNormalized.ok) {
      expect(pemPubNormalized.data.publicKeySpkiB64Url).toBe(keyPair.publicKeySpkiB64Url);
      expect(pemPubNormalized.data.publicKeySpkiB64Url).not.toContain('BEGIN PUBLIC KEY');
    }

    const strictKeyMissing = await executeIssueSovereignLeaseTool(
      {},
      { ownerId: 'owner_m', keyId: 'key_m', tier: 'MASTER', requireConfiguredKey: true },
    );
    expect(strictKeyMissing.ok).toBe(false);
    if (!strictKeyMissing.ok) expect(strictKeyMissing.code).toBe('EXECUTION_ERROR');

    // Strict Zod schemas reject unexpected fields & invalid nowUnixSec fails cleanly
    const extraField = await executeIssueSovereignLeaseTool(
      { unexpectedKey: true },
      { ownerId: 'owner_m', keyId: 'key_m', tier: 'MASTER' },
    );
    expect(extraField.ok).toBe(false);
    if (!extraField.ok) expect(extraField.code).toBe('INVALID_PARAMS');

    const badNow = await executeSyncSovereignOracleTool(
      {},
      { ownerId: 'owner_m', tier: 'MASTER', nowUnixSec: Number.NaN },
    );
    expect(badNow.ok).toBe(false);
    if (!badNow.ok) expect(badNow.code).toBe('INVALID_PARAMS');
  });
});
