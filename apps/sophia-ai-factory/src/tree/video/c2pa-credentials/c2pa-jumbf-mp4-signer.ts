/**
 * @module tree/video/c2pa-credentials/c2pa-jumbf-mp4-signer
 * Pure TypeScript, Cloudflare-Workers-compatible ISO BMFF (MP4) top-level box parser
 * and final-step C2PA Content Credentials (`uuid` JUMBF box) signer & verifier.
 *
 * Official C2PA JUMBF MP4 UUID: d8fec3d6-1b0e-483c-9297-5828877ec481
 * Ordering invariant: MUST execute strictly as the final post-FFmpeg step because
 * any FFmpeg re-encode or remux strips top-level `uuid` metadata boxes.
 */

export const C2PA_JUMBF_UUID_HEX = 'd8fec3d6-1b0e-483c-9297-5828877ec481';

export const C2PA_JUMBF_UUID_BYTES = new Uint8Array([
  0xd8, 0xfe, 0xc3, 0xd6, 0x1b, 0x0e, 0x48, 0x3c,
  0x92, 0x97, 0x58, 0x28, 0x87, 0x7e, 0xc4, 0x81,
]);

export type C2paDigitalSourceType =
  | 'http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia'
  | 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia';

export type C2paProductionMode = 'hybrid_real_ui_ai_hook' | 'full_ai_generated';

export type C2paSignatureAlgorithm = 'ECDSA-P256' | 'Ed25519';

export type PipelineStageName =
  | 'script_compliance'
  | 'scene_render'
  | 'vlm_5pass_qa'
  | 'ffmpeg_concat_mux'
  | 'ffmpeg_transcode'
  | 'ffmpeg_burn_captions'
  | 'c2pa_final_sign'
  | 'platform_publish';

export interface PipelineStageRecord {
  stage: PipelineStageName;
  status: 'pending' | 'running' | 'completed' | 'skipped';
}

export interface Mp4TopLevelBox {
  type: string;
  offset: number;
  size: number;
  headerSize: number;
  payloadOffset: number;
  payloadSize: number;
  uuidHex?: string;
}

export interface C2paModelLineageEntry {
  role: string;
  model: string;
  provider: string;
}

export interface C2paClaimManifest {
  claim_generator: 'Sophia AI Factory BYOK C2PA/1.0';
  claim_version: '2.1';
  title: string;
  format: 'video/mp4';
  instance_id: string;
  signed_at_iso: string;
  digital_source_type: C2paDigitalSourceType;
  production_mode: C2paProductionMode;
  component_model_lineage: readonly C2paModelLineageEntry[];
  eu_ai_act_art50: {
    compliant: true;
    article: 'Article 50(2) & 50(4)';
    machine_readable: true;
    synthetic_disclosure_required: boolean;
  };
  hard_binding: {
    alg: 'sha256';
    hash_hex: string;
    covered_boxes: string[];
  };
}

export interface SignMp4C2paInput {
  mp4Bytes: Uint8Array;
  privateKey: CryptoKey;
  signatureAlg: C2paSignatureAlgorithm;
  pipelineStageHistory: readonly PipelineStageRecord[];
  title: string;
  instanceId: string;
  productionMode: C2paProductionMode;
  componentModelLineage: readonly C2paModelLineageEntry[];
  signedAtIso?: string;
}

export interface SignMp4C2paResult {
  signedMp4Bytes: Uint8Array;
  manifest: C2paClaimManifest;
  signatureBase64: string;
  signatureAlg: C2paSignatureAlgorithm;
  uuidBoxOffset: number;
  uuidBoxSize: number;
}

export interface VerifyMp4C2paResult {
  valid: boolean;
  reason?:
    | 'INVALID_MP4_STRUCTURE'
    | 'C2PA_UUID_BOX_MISSING_OR_STRIPPED'
    | 'C2PA_PAYLOAD_CORRUPT'
    | 'C2PA_HARD_BINDING_HASH_MISMATCH'
    | 'C2PA_SIGNATURE_VERIFICATION_FAILED';
  manifest?: C2paClaimManifest;
  expectedHashHex?: string;
  actualHashHex?: string;
}

interface C2paJumbfEnvelope {
  manifest: C2paClaimManifest;
  signature_alg: C2paSignatureAlgorithm;
  signature_base64: string;
}

const FFMPEG_STAGES: ReadonlySet<PipelineStageName> = new Set([
  'ffmpeg_concat_mux',
  'ffmpeg_transcode',
  'ffmpeg_burn_captions',
]);

const JUMBF_MARKER = new Uint8Array([0x6a, 0x75, 0x6d, 0x62]); // ASCII 'jumb'
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function formatUuidHex(bytes: Uint8Array): string {
  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function readFourCC(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
}

function writeFourCC(target: Uint8Array, offset: number, fourCC: string): void {
  for (let i = 0; i < 4; i += 1) {
    target[offset + i] = fourCC.charCodeAt(i);
  }
}

function concatUint8Arrays(chunks: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) total += chunk.byteLength;
  const merged = new Uint8Array(total);
  let cursor = 0;
  for (const chunk of chunks) {
    merged.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  return merged;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Enforces that C2PA JUMBF signing runs strictly as the final post-FFmpeg step.
 * Throws C2PA_ORDERING_VIOLATION_MUST_RUN_AFTER_FFMPEG if any FFmpeg transform
 * is still pending/running, absent, or scheduled after C2PA signing.
 */
export function assertFinalPostFfmpegPipelineStage(
  pipelineStageHistory: readonly PipelineStageRecord[],
): void {
  const ffmpegRecords = pipelineStageHistory.filter((r) => FFMPEG_STAGES.has(r.stage));
  const hasCompletedFfmpeg = ffmpegRecords.some((r) => r.status === 'completed');

  if (!hasCompletedFfmpeg) {
    throw new Error(
      'C2PA_ORDERING_VIOLATION_MUST_RUN_AFTER_FFMPEG: No completed FFmpeg mux/transcode stage recorded prior to C2PA signing.',
    );
  }

  const unfinishedFfmpeg = ffmpegRecords.find((r) => r.status === 'pending' || r.status === 'running');
  if (unfinishedFfmpeg) {
    throw new Error(
      `C2PA_ORDERING_VIOLATION_MUST_RUN_AFTER_FFMPEG: FFmpeg stage "${unfinishedFfmpeg.stage}" is still "${unfinishedFfmpeg.status}".`,
    );
  }

  const signIndex = pipelineStageHistory.findIndex((r) => r.stage === 'c2pa_final_sign');
  if (signIndex !== -1) {
    const trailingFfmpeg = pipelineStageHistory
      .slice(signIndex + 1)
      .find((r) => FFMPEG_STAGES.has(r.stage) && r.status !== 'skipped');
    if (trailingFfmpeg) {
      throw new Error(
        `C2PA_ORDERING_VIOLATION_MUST_RUN_AFTER_FFMPEG: FFmpeg stage "${trailingFfmpeg.stage}" cannot follow c2pa_final_sign (it would strip the uuid box).`,
      );
    }
  }
}

function resolveBoxDimensions(
  view: DataView,
  byteLength: number,
  offset: number,
): { size: number; headerSize: number } {
  const size32 = view.getUint32(offset, false);
  if (size32 === 1) {
    if (offset + 16 > byteLength) {
      throw new Error(`INVALID_MP4_STRUCTURE: Truncated 64-bit extended box size at offset ${offset}.`);
    }
    const hi = view.getUint32(offset + 8, false);
    const lo = view.getUint32(offset + 12, false);
    return { size: hi * 0x100000000 + lo, headerSize: 16 };
  }
  if (size32 === 0) {
    return { size: byteLength - offset, headerSize: 8 };
  }
  return { size: size32, headerSize: 8 };
}

function parseSingleMp4Box(
  mp4Bytes: Uint8Array,
  view: DataView,
  offset: number,
): Mp4TopLevelBox {
  if (offset + 8 > mp4Bytes.byteLength) {
    throw new Error(`INVALID_MP4_STRUCTURE: Truncated box header at offset ${offset}.`);
  }

  const type = readFourCC(mp4Bytes, offset + 4);
  const { size, headerSize } = resolveBoxDimensions(view, mp4Bytes.byteLength, offset);

  if (size < headerSize || offset + size > mp4Bytes.byteLength) {
    throw new Error(
      `INVALID_MP4_STRUCTURE: Invalid box "${type}" size ${size} at offset ${offset} (buffer ${mp4Bytes.byteLength}).`,
    );
  }

  let uuidHex: string | undefined;
  let payloadOffset = offset + headerSize;
  let payloadSize = size - headerSize;

  if (type === 'uuid') {
    if (payloadSize < 16) {
      throw new Error(`INVALID_MP4_STRUCTURE: Truncated uuid box at offset ${offset}.`);
    }
    uuidHex = formatUuidHex(mp4Bytes.subarray(payloadOffset, payloadOffset + 16));
    payloadOffset += 16;
    payloadSize -= 16;
  }

  return { type, offset, size, headerSize, payloadOffset, payloadSize, uuidHex };
}

/**
 * Parses top-level ISO BMFF (MP4) boxes using big-endian DataView reads.
 */
export function parseMp4TopLevelBoxes(mp4Bytes: Uint8Array): Mp4TopLevelBox[] {
  if (mp4Bytes.byteLength < 8) {
    throw new Error('INVALID_MP4_STRUCTURE: Buffer too small for ISO BMFF header.');
  }

  const view = new DataView(mp4Bytes.buffer, mp4Bytes.byteOffset, mp4Bytes.byteLength);
  const boxes: Mp4TopLevelBox[] = [];
  let offset = 0;

  while (offset < mp4Bytes.byteLength) {
    const box = parseSingleMp4Box(mp4Bytes, view, offset);
    boxes.push(box);
    offset += box.size;
  }

  return boxes;
}

function assertValidMp4Boxes(boxes: readonly Mp4TopLevelBox[]): void {
  const types = new Set(boxes.map((b) => b.type));
  if (!types.has('ftyp')) {
    throw new Error('INVALID_MP4_STRUCTURE: Missing required "ftyp" box.');
  }
  if (!types.has('moov') || !types.has('mdat')) {
    throw new Error('INVALID_MP4_STRUCTURE: Missing required "moov" or "mdat" media box.');
  }
}

async function computeMp4MediaPayloadHash(
  mp4Bytes: Uint8Array,
  boxes: readonly Mp4TopLevelBox[],
): Promise<{ hashHex: string; coveredBoxes: string[] }> {
  const nonC2paChunks: Uint8Array[] = [];
  const coveredBoxes: string[] = [];

  for (const box of boxes) {
    if (box.type === 'uuid' && box.uuidHex === C2PA_JUMBF_UUID_HEX) {
      continue;
    }
    coveredBoxes.push(box.type);
    nonC2paChunks.push(mp4Bytes.subarray(box.offset, box.offset + box.size));
  }

  const combined = concatUint8Arrays(nonC2paChunks);
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(combined));
  return {
    hashHex: bytesToHex(new Uint8Array(digest)),
    coveredBoxes,
  };
}

function getWebCryptoAlgorithm(alg: C2paSignatureAlgorithm): EcdsaParams | AlgorithmIdentifier {
  return alg === 'ECDSA-P256' ? { name: 'ECDSA', hash: 'SHA-256' } : { name: 'Ed25519' };
}

function buildC2paUuidBox(envelope: C2paJumbfEnvelope): Uint8Array {
  const jsonBytes = textEncoder.encode(JSON.stringify(envelope));
  const totalSize = 8 + 16 + JUMBF_MARKER.byteLength + 4 + jsonBytes.byteLength;
  const box = new Uint8Array(totalSize);
  const view = new DataView(box.buffer);

  view.setUint32(0, totalSize, false);
  writeFourCC(box, 4, 'uuid');
  box.set(C2PA_JUMBF_UUID_BYTES, 8);
  box.set(JUMBF_MARKER, 24);
  view.setUint32(28, jsonBytes.byteLength, false);
  box.set(jsonBytes, 32);
  return box;
}

/**
 * Signs an MP4 buffer with C2PA Content Credentials in a top-level `uuid` JUMBF box.
 * Must run strictly as the final post-FFmpeg pipeline step.
 */
export async function signMp4WithC2paContentCredentials(
  input: SignMp4C2paInput,
): Promise<SignMp4C2paResult> {
  assertFinalPostFfmpegPipelineStage(input.pipelineStageHistory);

  const boxes = parseMp4TopLevelBoxes(input.mp4Bytes);
  assertValidMp4Boxes(boxes);

  const baseChunks = boxes
    .filter((b) => !(b.type === 'uuid' && b.uuidHex === C2PA_JUMBF_UUID_HEX))
    .map((b) => input.mp4Bytes.subarray(b.offset, b.offset + b.size));
  const cleanMp4Bytes = concatUint8Arrays(baseChunks);

  const { hashHex, coveredBoxes } = await computeMp4MediaPayloadHash(input.mp4Bytes, boxes);
  const digitalSourceType: C2paDigitalSourceType =
    input.productionMode === 'hybrid_real_ui_ai_hook'
      ? 'http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia'
      : 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia';

  const manifest: C2paClaimManifest = {
    claim_generator: 'Sophia AI Factory BYOK C2PA/1.0',
    claim_version: '2.1',
    title: input.title,
    format: 'video/mp4',
    instance_id: input.instanceId,
    signed_at_iso: input.signedAtIso ?? new Date().toISOString(),
    digital_source_type: digitalSourceType,
    production_mode: input.productionMode,
    component_model_lineage: input.componentModelLineage,
    eu_ai_act_art50: {
      compliant: true,
      article: 'Article 50(2) & 50(4)',
      machine_readable: true,
      synthetic_disclosure_required: true,
    },
    hard_binding: {
      alg: 'sha256',
      hash_hex: hashHex,
      covered_boxes: coveredBoxes,
    },
  };

  const manifestBytes = textEncoder.encode(JSON.stringify(manifest));
  const rawSignature = await crypto.subtle.sign(
    getWebCryptoAlgorithm(input.signatureAlg),
    input.privateKey,
    toArrayBuffer(manifestBytes),
  );
  const signatureBase64 = bytesToBase64(new Uint8Array(rawSignature));

  const uuidBox = buildC2paUuidBox({
    manifest,
    signature_alg: input.signatureAlg,
    signature_base64: signatureBase64,
  });

  const signedMp4Bytes = concatUint8Arrays([cleanMp4Bytes, uuidBox]);

  return {
    signedMp4Bytes,
    manifest,
    signatureBase64,
    signatureAlg: input.signatureAlg,
    uuidBoxOffset: cleanMp4Bytes.byteLength,
    uuidBoxSize: uuidBox.byteLength,
  };
}

function decodeC2paEnvelope(payload: Uint8Array): C2paJumbfEnvelope | null {
  if (payload.byteLength < 8 || readFourCC(payload, 0) !== 'jumb') {
    return null;
  }
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const jsonLength = view.getUint32(4, false);
  // Enforce exact payload framing to prevent parser-differential trailing byte smuggling
  if (8 + jsonLength !== payload.byteLength) {
    return null;
  }
  try {
    const jsonText = textDecoder.decode(payload.subarray(8, 8 + jsonLength));
    return JSON.parse(jsonText) as C2paJumbfEnvelope;
  } catch {
    return null;
  }
}

/**
 * Verifies a C2PA-signed MP4 buffer against a Web Crypto public key.
 * Deterministically detects FFmpeg `uuid` box stripping, duplicate C2PA boxes,
 * 1-byte `mdat`/`moov` tampering, and cryptographic signature mismatches.
 */
export async function verifyMp4C2paContentCredentials(
  mp4Bytes: Uint8Array,
  publicKey: CryptoKey,
): Promise<VerifyMp4C2paResult> {
  let boxes: Mp4TopLevelBox[];
  try {
    boxes = parseMp4TopLevelBoxes(mp4Bytes);
    assertValidMp4Boxes(boxes);
  } catch {
    return { valid: false, reason: 'INVALID_MP4_STRUCTURE' };
  }

  const c2paBoxes = boxes.filter((b) => b.type === 'uuid' && b.uuidHex === C2PA_JUMBF_UUID_HEX);
  if (c2paBoxes.length !== 1) {
    return {
      valid: false,
      reason:
        c2paBoxes.length === 0 ? 'C2PA_UUID_BOX_MISSING_OR_STRIPPED' : 'C2PA_PAYLOAD_CORRUPT',
    };
  }

  const c2paBox = c2paBoxes[0];
  const payload = mp4Bytes.subarray(c2paBox.payloadOffset, c2paBox.payloadOffset + c2paBox.payloadSize);
  const envelope = decodeC2paEnvelope(payload);
  if (!envelope) {
    return { valid: false, reason: 'C2PA_PAYLOAD_CORRUPT' };
  }

  const { hashHex } = await computeMp4MediaPayloadHash(mp4Bytes, boxes);
  const expectedHashHex = envelope.manifest?.hard_binding?.hash_hex;
  if (!expectedHashHex || hashHex !== expectedHashHex) {
    return {
      valid: false,
      reason: 'C2PA_HARD_BINDING_HASH_MISMATCH',
      manifest: envelope.manifest,
      expectedHashHex,
      actualHashHex: hashHex,
    };
  }

  try {
    const manifestBytes = textEncoder.encode(JSON.stringify(envelope.manifest));
    const sigBytes = base64ToBytes(envelope.signature_base64);
    const verified = await crypto.subtle.verify(
      getWebCryptoAlgorithm(envelope.signature_alg),
      publicKey,
      toArrayBuffer(sigBytes),
      toArrayBuffer(manifestBytes),
    );
    if (!verified) {
      return {
        valid: false,
        reason: 'C2PA_SIGNATURE_VERIFICATION_FAILED',
        manifest: envelope.manifest,
      };
    }
  } catch {
    return {
      valid: false,
      reason: 'C2PA_SIGNATURE_VERIFICATION_FAILED',
      manifest: envelope.manifest,
    };
  }

  return {
    valid: true,
    manifest: envelope.manifest,
    expectedHashHex,
    actualHashHex: hashHex,
  };
}

/**
 * Builds a minimal, structurally valid ISO BMFF MP4 buffer (`ftyp` + `moov` + `mdat`)
 * for deterministic testing and dry-run verification without external binary fixtures.
 */
export function buildMinimalValidMp4Fixture(mdatPayload?: Uint8Array): Uint8Array {
  const ftypBody = textEncoder.encode('isom\x00\x00\x02\x00isommp41');
  const ftyp = new Uint8Array(8 + ftypBody.byteLength);
  new DataView(ftyp.buffer).setUint32(0, ftyp.byteLength, false);
  writeFourCC(ftyp, 4, 'ftyp');
  ftyp.set(ftypBody, 8);

  const moovBody = new Uint8Array([0x00, 0x00, 0x00, 0x08, 0x6d, 0x76, 0x68, 0x64]);
  const moov = new Uint8Array(8 + moovBody.byteLength);
  new DataView(moov.buffer).setUint32(0, moov.byteLength, false);
  writeFourCC(moov, 4, 'moov');
  moov.set(moovBody, 8);

  const mediaData = mdatPayload ?? textEncoder.encode('SOPHIA_RENDERED_H264_AAC_STREAM_BYTES');
  const mdat = new Uint8Array(8 + mediaData.byteLength);
  new DataView(mdat.buffer).setUint32(0, mdat.byteLength, false);
  writeFourCC(mdat, 4, 'mdat');
  mdat.set(mediaData, 8);

  return concatUint8Arrays([ftyp, moov, mdat]);
}
