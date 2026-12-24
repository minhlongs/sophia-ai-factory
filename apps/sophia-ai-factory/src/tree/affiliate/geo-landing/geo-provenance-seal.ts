/**
 * Edge-Compatible Binary SHA-256 Merkle Provenance Seal Verifier & Dual-Read GEO Citation Formatter.
 *
 * Implements the exact RFC 6962 domain-separated (`zai:leaf:v1:` / `zai:node:v1:`) verifier
 * with odd-node promotion matching ZAi's `buildZaiMerkleProvenanceSeal` bit-for-bit using a
 * zero-dependency pure-JS SHA-256 implementation compatible with Cloudflare Workers and Edge runtimes.
 *
 * Layer: tree/affiliate/geo-landing (imports seed & sibling tree only)
 * @module tree/affiliate/geo-landing/geo-provenance-seal
 */

import type { GeoLocale } from './geo-affiliate-types';

export const EDGE_PROVENANCE_SEAL_SCHEMA = 'zai.provenance_seal.v1' as const;
export const EDGE_PROVENANCE_SETTLEMENT_MODEL = 'brand_direct_to_creator' as const;

export const EDGE_MERKLE_LEAF_PREFIX = 'zai:leaf:v1:' as const;
export const EDGE_MERKLE_NODE_PREFIX = 'zai:node:v1:' as const;
export const EDGE_APPROVAL_COMMITMENT_PREFIX = 'zai:approval:v1:' as const;
export const EDGE_COMPOSITE_SEAL_PREFIX = 'zai:composite:v1:' as const;

const SHA256_HEX_RE = /^[a-f0-9]{64}$/;
const ISO_8601_UTC_OR_OFFSET_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const REGISTRABLE_DOMAIN_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export interface IncomingVerifiedClaim {
  readonly claim: string;
  readonly evidenceSha256: string;
  readonly sourceUrl: string;
}

export interface IncomingHumanApprovalProof {
  readonly approvedBy: string;
  readonly approvedAt: string;
  readonly approvalRef?: string | null;
}

export interface IncomingZaiProvenanceSeal {
  readonly schema: 'zai.provenance_seal.v1';
  readonly campaignId: string;
  readonly programId: string;
  readonly registrableDomain: string;
  readonly evidenceMerkleRoot: string;
  readonly leafHashes: readonly string[];
  readonly approvalCommitmentSha256: string;
  readonly buildAttestationSha256: string | null;
  readonly compositeSealSha256: string;
  readonly claimCount: number;
  readonly settlementModel: 'brand_direct_to_creator';
  readonly sealedAtIso: string;
}

export interface IncomingProvenanceSuppliedData {
  readonly verifiedClaims: readonly IncomingVerifiedClaim[];
  readonly humanApprovalProof: IncomingHumanApprovalProof;
  readonly buildAttestationSha256?: string | null;
}

export type EdgeProvenanceVerificationReason =
  | 'VALID'
  | 'INVALID_SEAL_FORMAT'
  | 'CLAIM_TAMPERED'
  | 'APPROVAL_TAMPERED'
  | 'MERKLE_ROOT_MISMATCH'
  | 'COMPOSITE_SEAL_MISMATCH';

export interface EdgeProvenanceVerificationResult {
  readonly valid: boolean;
  readonly reason: EdgeProvenanceVerificationReason;
  readonly recomputedMerkleRoot: string | null;
  readonly recomputedCompositeSeal: string | null;
}

export interface GeoProvenanceJsonLdMetadata {
  readonly identifier: {
    readonly '@type': 'PropertyValue';
    readonly propertyID: 'zai.provenance_seal.v1';
    readonly value: string;
  };
  readonly isBasedOn: {
    readonly '@type': 'CreativeWork';
    readonly name: string;
    readonly identifier: string;
    readonly datePublished: string;
    readonly additionalProperty: readonly {
      readonly '@type': 'PropertyValue';
      readonly name: string;
      readonly value: string;
    }[];
  };
}

export interface GeoProvenanceBadgeMeta {
  readonly verified: boolean;
  readonly status: 'verified' | 'unverified';
  readonly locale: GeoLocale;
  readonly label: string;
  readonly subtitle: string;
  readonly shortRoot: string;
  readonly shortCompositeSeal: string;
  readonly evidenceMerkleRoot: string;
  readonly compositeSealSha256: string;
  readonly claimCount: number;
  readonly sealedAtIso: string;
  readonly settlementModel: 'brand_direct_to_creator';
  readonly reason: EdgeProvenanceVerificationReason;
  readonly jsonLdMetadata: GeoProvenanceJsonLdMetadata;
}

function rotr32(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function encodeUtf8(input: string): Uint8Array {
  return new TextEncoder().encode(input);
}

function sanitizeInlineField(value: unknown, fallback: string): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const cleaned = value.replace(/[\r\n\t`<>]/g, '').trim();
  return cleaned.length > 0 ? cleaned : fallback;
}

/**
 * Pure-JS FIPS 180-4 SHA-256 returning lowercase 64-char hex.
 * Runs identically in Cloudflare Workers, Edge runtimes, jsdom, and Node.js.
 */
export function edgeSha256Hex(input: string): string {
  const bytes = encodeUtf8(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export function canonicalizeEdgeClaim(claim: IncomingVerifiedClaim): string {
  return JSON.stringify({
    claim: claim.claim.trim(),
    evidenceSha256: claim.evidenceSha256.trim().toLowerCase(),
    sourceUrl: claim.sourceUrl.trim(),
  });
}

export function hashEdgeMerkleLeaf(canonicalClaimRecord: string): string {
  return edgeSha256Hex(`${EDGE_MERKLE_LEAF_PREFIX}${canonicalClaimRecord}`);
}

export function hashEdgeMerkleNode(leftHex: string, rightHex: string): string {
  return edgeSha256Hex(`${EDGE_MERKLE_NODE_PREFIX}${leftHex}:${rightHex}`);
}

export function computeEdgeMerkleRoot(leafHashes: readonly string[]): string {
  if (leafHashes.length === 0) {
    throw new Error('Cannot compute Merkle root for empty leaf set.');
  }
  let level: string[] = [...leafHashes];
  while (level.length > 1) {
    const nextLevel: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1];
      nextLevel.push(right === undefined ? left : hashEdgeMerkleNode(left, right));
    }
    level = nextLevel;
  }
  return level[0];
}

function computeEdgeApprovalCommitment(proof: IncomingHumanApprovalProof): string {
  const canonical = JSON.stringify({
    approvalRef: proof.approvalRef?.trim() || null,
    approvedAt: proof.approvedAt.trim(),
    approvedBy: proof.approvedBy.trim(),
  });
  return edgeSha256Hex(`${EDGE_APPROVAL_COMMITMENT_PREFIX}${canonical}`);
}

function computeEdgeCompositeSeal(params: {
  readonly schema: typeof EDGE_PROVENANCE_SEAL_SCHEMA;
  readonly campaignId: string;
  readonly programId: string;
  readonly registrableDomain: string;
  readonly evidenceMerkleRoot: string;
  readonly approvalCommitmentSha256: string;
  readonly buildAttestationSha256: string | null;
  readonly claimCount: number;
  readonly settlementModel: typeof EDGE_PROVENANCE_SETTLEMENT_MODEL;
  readonly sealedAtIso: string;
}): string {
  const canonical = JSON.stringify({
    approvalCommitmentSha256: params.approvalCommitmentSha256,
    buildAttestationSha256: params.buildAttestationSha256,
    campaignId: params.campaignId.trim(),
    claimCount: params.claimCount,
    evidenceMerkleRoot: params.evidenceMerkleRoot,
    programId: params.programId.trim(),
    registrableDomain: params.registrableDomain.trim().toLowerCase(),
    schema: params.schema,
    sealedAtIso: params.sealedAtIso.trim(),
    settlementModel: params.settlementModel,
  });
  return edgeSha256Hex(`${EDGE_COMPOSITE_SEAL_PREFIX}${canonical}`);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidClaimEntry(claim: unknown): claim is IncomingVerifiedClaim {
  if (!claim || typeof claim !== 'object') {
    return false;
  }
  const record = claim as Record<string, unknown>;
  return (
    isNonEmptyString(record.claim) &&
    isNonEmptyString(record.evidenceSha256) &&
    isNonEmptyString(record.sourceUrl)
  );
}

function isValidApprovalEntry(proof: unknown): proof is IncomingHumanApprovalProof {
  if (!proof || typeof proof !== 'object') {
    return false;
  }
  const record = proof as Record<string, unknown>;
  return (
    isNonEmptyString(record.approvedBy) &&
    isNonEmptyString(record.approvedAt) &&
    (record.approvalRef === undefined ||
      record.approvalRef === null ||
      typeof record.approvalRef === 'string')
  );
}

function isValidSealShape(seal: unknown): seal is IncomingZaiProvenanceSeal {
  if (!seal || typeof seal !== 'object') {
    return false;
  }
  const candidate = seal as Record<string, unknown>;
  if (
    candidate.schema !== EDGE_PROVENANCE_SEAL_SCHEMA ||
    candidate.settlementModel !== EDGE_PROVENANCE_SETTLEMENT_MODEL ||
    !isNonEmptyString(candidate.campaignId) ||
    !isNonEmptyString(candidate.programId) ||
    typeof candidate.registrableDomain !== 'string' ||
    !REGISTRABLE_DOMAIN_RE.test(candidate.registrableDomain) ||
    typeof candidate.sealedAtIso !== 'string' ||
    !ISO_8601_UTC_OR_OFFSET_RE.test(candidate.sealedAtIso) ||
    typeof candidate.evidenceMerkleRoot !== 'string' ||
    !SHA256_HEX_RE.test(candidate.evidenceMerkleRoot) ||
    typeof candidate.approvalCommitmentSha256 !== 'string' ||
    !SHA256_HEX_RE.test(candidate.approvalCommitmentSha256) ||
    typeof candidate.compositeSealSha256 !== 'string' ||
    !SHA256_HEX_RE.test(candidate.compositeSealSha256) ||
    (candidate.buildAttestationSha256 !== null &&
      (typeof candidate.buildAttestationSha256 !== 'string' ||
        !SHA256_HEX_RE.test(candidate.buildAttestationSha256))) ||
    typeof candidate.claimCount !== 'number' ||
    !Number.isInteger(candidate.claimCount) ||
    candidate.claimCount <= 0 ||
    !Array.isArray(candidate.leafHashes) ||
    candidate.leafHashes.length === 0
  ) {
    return false;
  }

  return candidate.leafHashes.every((hash) => typeof hash === 'string' && SHA256_HEX_RE.test(hash));
}

export function verifyIncomingZaiProvenanceSeal(
  seal: IncomingZaiProvenanceSeal,
  supplied: IncomingProvenanceSuppliedData,
): EdgeProvenanceVerificationResult {
  if (!isValidSealShape(seal)) {
    return {
      valid: false,
      reason: 'INVALID_SEAL_FORMAT',
      recomputedMerkleRoot: null,
      recomputedCompositeSeal: null,
    };
  }

  if (
    !supplied ||
    typeof supplied !== 'object' ||
    !Array.isArray(supplied.verifiedClaims) ||
    supplied.verifiedClaims.length === 0 ||
    seal.claimCount !== seal.leafHashes.length ||
    supplied.verifiedClaims.length !== seal.leafHashes.length ||
    !supplied.verifiedClaims.every(isValidClaimEntry)
  ) {
    return {
      valid: false,
      reason: 'CLAIM_TAMPERED',
      recomputedMerkleRoot: null,
      recomputedCompositeSeal: null,
    };
  }

  const orderedExpectedLeaves = supplied.verifiedClaims
    .map(canonicalizeEdgeClaim)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .map(hashEdgeMerkleLeaf);

  for (let i = 0; i < orderedExpectedLeaves.length; i++) {
    if (orderedExpectedLeaves[i] !== seal.leafHashes[i]) {
      return {
        valid: false,
        reason: 'CLAIM_TAMPERED',
        recomputedMerkleRoot: computeEdgeMerkleRoot(orderedExpectedLeaves),
        recomputedCompositeSeal: null,
      };
    }
  }

  const recomputedMerkleRoot = computeEdgeMerkleRoot(seal.leafHashes);
  if (recomputedMerkleRoot !== seal.evidenceMerkleRoot) {
    return {
      valid: false,
      reason: 'MERKLE_ROOT_MISMATCH',
      recomputedMerkleRoot,
      recomputedCompositeSeal: null,
    };
  }

  if (!isValidApprovalEntry(supplied.humanApprovalProof)) {
    return {
      valid: false,
      reason: 'APPROVAL_TAMPERED',
      recomputedMerkleRoot,
      recomputedCompositeSeal: null,
    };
  }

  const recomputedApproval = computeEdgeApprovalCommitment(supplied.humanApprovalProof);
  if (recomputedApproval !== seal.approvalCommitmentSha256) {
    return {
      valid: false,
      reason: 'APPROVAL_TAMPERED',
      recomputedMerkleRoot,
      recomputedCompositeSeal: null,
    };
  }

  const effectiveBuildAttestation =
    supplied.buildAttestationSha256 !== undefined
      ? supplied.buildAttestationSha256?.trim().toLowerCase() || null
      : seal.buildAttestationSha256;

  const recomputedCompositeSeal = computeEdgeCompositeSeal({
    schema: EDGE_PROVENANCE_SEAL_SCHEMA,
    campaignId: seal.campaignId,
    programId: seal.programId,
    registrableDomain: seal.registrableDomain,
    evidenceMerkleRoot: recomputedMerkleRoot,
    approvalCommitmentSha256: recomputedApproval,
    buildAttestationSha256: effectiveBuildAttestation,
    claimCount: seal.claimCount,
    settlementModel: EDGE_PROVENANCE_SETTLEMENT_MODEL,
    sealedAtIso: seal.sealedAtIso,
  });

  if (recomputedCompositeSeal !== seal.compositeSealSha256) {
    return {
      valid: false,
      reason: 'COMPOSITE_SEAL_MISMATCH',
      recomputedMerkleRoot,
      recomputedCompositeSeal,
    };
  }

  return {
    valid: true,
    reason: 'VALID',
    recomputedMerkleRoot,
    recomputedCompositeSeal,
  };
}

interface SafeDisplayFields {
  readonly domain: string;
  readonly evidenceMerkleRoot: string;
  readonly approvalCommitmentSha256: string;
  readonly buildAttestationSha256: string | null;
  readonly compositeSealSha256: string;
  readonly claimCount: number;
  readonly sealedAtIso: string;
}

function extractSafeDisplayFields(
  seal: IncomingZaiProvenanceSeal,
  verification: EdgeProvenanceVerificationResult,
): SafeDisplayFields {
  if (verification.reason === 'INVALID_SEAL_FORMAT' || !isValidSealShape(seal)) {
    return {
      domain: 'INVALID_FORMAT',
      evidenceMerkleRoot: 'INVALID_FORMAT',
      approvalCommitmentSha256: 'INVALID_FORMAT',
      buildAttestationSha256: null,
      compositeSealSha256: 'INVALID_FORMAT',
      claimCount: 0,
      sealedAtIso: 'INVALID_FORMAT',
    };
  }

  return {
    domain: sanitizeInlineField(seal.registrableDomain, 'INVALID_FORMAT'),
    evidenceMerkleRoot: seal.evidenceMerkleRoot,
    approvalCommitmentSha256: seal.approvalCommitmentSha256,
    buildAttestationSha256: seal.buildAttestationSha256,
    compositeSealSha256: seal.compositeSealSha256,
    claimCount: seal.claimCount,
    sealedAtIso: seal.sealedAtIso,
  };
}

export function buildGeoProvenanceJsonLdMetadata(
  seal: IncomingZaiProvenanceSeal,
  verification: EdgeProvenanceVerificationResult,
): GeoProvenanceJsonLdMetadata {
  const safe = extractSafeDisplayFields(seal, verification);
  const properties: {
    readonly '@type': 'PropertyValue';
    readonly name: string;
    readonly value: string;
  }[] = [
    { '@type': 'PropertyValue', name: 'evidenceMerkleRoot', value: safe.evidenceMerkleRoot },
    {
      '@type': 'PropertyValue',
      name: 'approvalCommitmentSha256',
      value: safe.approvalCommitmentSha256,
    },
    { '@type': 'PropertyValue', name: 'claimCount', value: String(safe.claimCount) },
    { '@type': 'PropertyValue', name: 'settlementModel', value: EDGE_PROVENANCE_SETTLEMENT_MODEL },
    { '@type': 'PropertyValue', name: 'verificationStatus', value: verification.reason },
  ];

  if (safe.buildAttestationSha256) {
    properties.push({
      '@type': 'PropertyValue',
      name: 'buildAttestationSha256',
      value: safe.buildAttestationSha256,
    });
  }

  return {
    identifier: {
      '@type': 'PropertyValue',
      propertyID: EDGE_PROVENANCE_SEAL_SCHEMA,
      value: safe.compositeSealSha256,
    },
    isBasedOn: {
      '@type': 'CreativeWork',
      name: `ZAi Sovereign Merkle Provenance Chain (${safe.domain})`,
      identifier: `urn:sha256:${safe.evidenceMerkleRoot}`,
      datePublished: safe.sealedAtIso,
      additionalProperty: properties,
    },
  };
}

export function buildGeoProvenanceBadgeMeta(
  seal: IncomingZaiProvenanceSeal,
  verification: EdgeProvenanceVerificationResult,
  locale: GeoLocale = 'en',
): GeoProvenanceBadgeMeta {
  const safe = extractSafeDisplayFields(seal, verification);
  const isVi = locale === 'vi';
  const verified = verification.valid;
  const shortRoot = safe.evidenceMerkleRoot.slice(0, 12);
  const shortCompositeSeal = safe.compositeSealSha256.slice(0, 12);

  let label: string;
  let subtitle: string;
  if (verified) {
    label = isVi
      ? 'Chứng thực Merkle SHA-256 bởi Sophia × ZAi'
      : 'Sophia × ZAi SHA-256 Merkle Verified';
    subtitle = isVi
      ? `${safe.claimCount} tuyên bố đã xác minh từ nguồn gốc • Phê duyệt Exit-7 • Đối soát trực tiếp từ hãng`
      : `${safe.claimCount} source-verified claims • Exit-7 human approved • Direct-brand settlement`;
  } else {
    label = isVi
      ? 'Chứng thực Merkle chưa hợp lệ (Cần kiểm tra)'
      : 'Merkle Provenance Unverified (Audit Required)';
    subtitle = isVi
      ? `Phát hiện sai lệch chuỗi băm (${verification.reason})`
      : `Provenance chain mismatch detected (${verification.reason})`;
  }

  return {
    verified,
    status: verified ? 'verified' : 'unverified',
    locale,
    label,
    subtitle,
    shortRoot,
    shortCompositeSeal,
    evidenceMerkleRoot: safe.evidenceMerkleRoot,
    compositeSealSha256: safe.compositeSealSha256,
    claimCount: safe.claimCount,
    sealedAtIso: safe.sealedAtIso,
    settlementModel: EDGE_PROVENANCE_SETTLEMENT_MODEL,
    reason: verification.reason,
    jsonLdMetadata: buildGeoProvenanceJsonLdMetadata(seal, verification),
  };
}

export function formatDualReadProvenanceMarkdownBlock(
  seal: IncomingZaiProvenanceSeal,
  verification: EdgeProvenanceVerificationResult,
  locale: GeoLocale = 'en',
): string {
  const safe = extractSafeDisplayFields(seal, verification);
  const badge = buildGeoProvenanceBadgeMeta(seal, verification, locale);
  const isVi = locale === 'vi';
  const heading = isVi
    ? '## Chứng thực Nguồn gốc Merkle SHA-256 (Dual-Read Provenance Seal)'
    : '## Cryptographic Merkle Provenance Seal (Dual-Read Verification)';
  const statusText = badge.verified
    ? isVi
      ? 'HỢP LỆ (VERIFIED)'
      : 'VERIFIED'
    : isVi
      ? `KHÔNG HỢP LỆ (${badge.reason})`
      : `UNVERIFIED (${badge.reason})`;

  const lines: (string | null)[] = [
    heading,
    '',
    `> **${badge.label}** — ${badge.subtitle}`,
    '',
    `- **Schema:** \`${EDGE_PROVENANCE_SEAL_SCHEMA}\``,
    `- **${isVi ? 'Trạng thái xác thực' : 'Verification Status'}:** \`${statusText}\``,
    `- **${isVi ? 'Tên miền xác minh' : 'Verified Domain'}:** \`${safe.domain}\``,
    `- **${isVi ? 'Số tuyên bố đã niêm phong' : 'Sealed Claims'}:** ${safe.claimCount}`,
    `- **Evidence Merkle Root (SHA-256):** \`${safe.evidenceMerkleRoot}\``,
    `- **Exit-7 Approval Commitment (SHA-256):** \`${safe.approvalCommitmentSha256}\``,
    safe.buildAttestationSha256
      ? `- **Build Attestation (SHA-256):** \`${safe.buildAttestationSha256}\``
      : null,
    `- **Composite Seal (SHA-256):** \`${safe.compositeSealSha256}\``,
    `- **${isVi ? 'Mô hình thanh toán' : 'Settlement Model'}:** \`${EDGE_PROVENANCE_SETTLEMENT_MODEL}\``,
    `- **${isVi ? 'Thời điểm niêm phong' : 'Sealed At'}:** \`${safe.sealedAtIso}\``,
    '',
  ];

  return lines.filter((line): line is string => line !== null).join('\n');
}
