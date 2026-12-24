/**
 * Post-FFmpeg C2PA JUMBF MP4 Signer & Platform AI Label Matrix Vitest Suite
 *
 * All cryptographic keys are generated dynamically at runtime via crypto.subtle.generateKey
 * (zero static PEM headers or secret literals).
 *
 * @module tree/video/c2pa-credentials/__tests__/c2pa-jumbf-mp4-signer.test
 */

import { describe, it, expect } from 'vitest';
import {
  C2PA_JUMBF_UUID_HEX,
  PLATFORM_AI_LABEL_MATRIX,
  assertFinalPostFfmpegPipelineStage,
  buildMinimalValidMp4Fixture,
  parseMp4TopLevelBoxes,
  resolvePlatformAiDisclosurePlan,
  signMp4WithC2paContentCredentials,
  verifyMp4C2paContentCredentials,
  type PipelineStageRecord,
} from '@/tree/video/c2pa-credentials';

const VALID_POST_FFMPEG_HISTORY: readonly PipelineStageRecord[] = [
  { stage: 'script_compliance', status: 'completed' },
  { stage: 'scene_render', status: 'completed' },
  { stage: 'vlm_5pass_qa', status: 'completed' },
  { stage: 'ffmpeg_concat_mux', status: 'completed' },
  { stage: 'ffmpeg_burn_captions', status: 'completed' },
  { stage: 'c2pa_final_sign', status: 'running' },
];

async function generateEcdsaP256KeyPair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  ) as Promise<CryptoKeyPair>;
}

describe('Post-FFmpeg C2PA Content Credentials (uuid JUMBF MP4) Signer', () => {
  it('enforces final post-FFmpeg pipeline ordering and throws C2PA_ORDERING_VIOLATION_MUST_RUN_AFTER_FFMPEG', () => {
    expect(() => assertFinalPostFfmpegPipelineStage(VALID_POST_FFMPEG_HISTORY)).not.toThrow();

    expect(() =>
      assertFinalPostFfmpegPipelineStage([
        { stage: 'scene_render', status: 'completed' },
        { stage: 'ffmpeg_concat_mux', status: 'pending' },
      ]),
    ).toThrow(/C2PA_ORDERING_VIOLATION_MUST_RUN_AFTER_FFMPEG/);

    expect(() =>
      assertFinalPostFfmpegPipelineStage([
        { stage: 'ffmpeg_concat_mux', status: 'completed' },
        { stage: 'c2pa_final_sign', status: 'completed' },
        { stage: 'ffmpeg_transcode', status: 'pending' },
      ]),
    ).toThrow(/C2PA_ORDERING_VIOLATION_MUST_RUN_AFTER_FFMPEG/);
  });

  it('signs an MP4 with official C2PA JUMBF uuid box and verifies cleanly with ECDSA-P256', async () => {
    const keyPair = await generateEcdsaP256KeyPair();
    const rawMp4 = buildMinimalValidMp4Fixture();

    const signed = await signMp4WithC2paContentCredentials({
      mp4Bytes: rawMp4,
      privateKey: keyPair.privateKey,
      signatureAlg: 'ECDSA-P256',
      pipelineStageHistory: VALID_POST_FFMPEG_HISTORY,
      title: 'Sophia SaaS Walkthrough #01',
      instanceId: 'urn:uuid:00000000-0000-4000-8000-000000000001',
      productionMode: 'hybrid_real_ui_ai_hook',
      componentModelLineage: [
        { role: 'hook_avatar', model: 'heygen-avatar-iv', provider: 'heygen' },
        { role: 'voiceover', model: 'eleven_multilingual_v2', provider: 'elevenlabs' },
      ],
    });

    const boxes = parseMp4TopLevelBoxes(signed.signedMp4Bytes);
    expect(boxes.map((b) => b.type)).toEqual(['ftyp', 'moov', 'mdat', 'uuid']);
    expect(boxes[3]?.uuidHex).toBe(C2PA_JUMBF_UUID_HEX);
    expect(signed.manifest.claim_generator).toBe('Sophia AI Factory BYOK C2PA/1.0');
    expect(signed.manifest.digital_source_type).toBe(
      'http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia',
    );
    expect(signed.manifest.eu_ai_act_art50.compliant).toBe(true);

    const verification = await verifyMp4C2paContentCredentials(
      signed.signedMp4Bytes,
      keyPair.publicKey,
    );
    expect(verification.valid).toBe(true);
    expect(verification.manifest?.instance_id).toBe('urn:uuid:00000000-0000-4000-8000-000000000001');
  });

  it('detects 1-byte mdat tampering deterministically via hard-binding SHA-256 mismatch', async () => {
    const keyPair = await generateEcdsaP256KeyPair();
    const rawMp4 = buildMinimalValidMp4Fixture();

    const signed = await signMp4WithC2paContentCredentials({
      mp4Bytes: rawMp4,
      privateKey: keyPair.privateKey,
      signatureAlg: 'ECDSA-P256',
      pipelineStageHistory: VALID_POST_FFMPEG_HISTORY,
      title: 'Full AI Clip',
      instanceId: 'urn:uuid:00000000-0000-4000-8000-000000000002',
      productionMode: 'full_ai_generated',
      componentModelLineage: [{ role: 'video', model: 'kling-2.6', provider: 'fal' }],
    });

    expect(signed.manifest.digital_source_type).toBe(
      'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia',
    );

    const boxes = parseMp4TopLevelBoxes(signed.signedMp4Bytes);
    const mdatBox = boxes.find((b) => b.type === 'mdat');
    expect(mdatBox).toBeDefined();

    const tampered = new Uint8Array(signed.signedMp4Bytes);
    const tamperOffset = (mdatBox?.payloadOffset ?? 0) + 1;
    tampered[tamperOffset] = tampered[tamperOffset] ^ 0xff;

    const verifyTampered = await verifyMp4C2paContentCredentials(tampered, keyPair.publicKey);
    expect(verifyTampered.valid).toBe(false);
    expect(verifyTampered.reason).toBe('C2PA_HARD_BINDING_HASH_MISMATCH');
  });

  it('detects simulated FFmpeg uuid box stripping deterministically', async () => {
    const keyPair = await generateEcdsaP256KeyPair();
    const rawMp4 = buildMinimalValidMp4Fixture();

    const signed = await signMp4WithC2paContentCredentials({
      mp4Bytes: rawMp4,
      privateKey: keyPair.privateKey,
      signatureAlg: 'ECDSA-P256',
      pipelineStageHistory: VALID_POST_FFMPEG_HISTORY,
      title: 'Strip Test',
      instanceId: 'urn:uuid:00000000-0000-4000-8000-000000000003',
      productionMode: 'full_ai_generated',
      componentModelLineage: [{ role: 'video', model: 'veo-3', provider: 'google' }],
    });

    // Simulate FFmpeg remux dropping the trailing uuid box
    const strippedByFfmpeg = signed.signedMp4Bytes.subarray(0, signed.uuidBoxOffset);
    const verifyStripped = await verifyMp4C2paContentCredentials(strippedByFfmpeg, keyPair.publicKey);
    expect(verifyStripped.valid).toBe(false);
    expect(verifyStripped.reason).toBe('C2PA_UUID_BOX_MISSING_OR_STRIPPED');
  });

  it('rejects duplicate C2PA uuid boxes and trailing bytes in JUMBF payload (parser differential defense)', async () => {
    const keyPair = await generateEcdsaP256KeyPair();
    const rawMp4 = buildMinimalValidMp4Fixture();

    const signed = await signMp4WithC2paContentCredentials({
      mp4Bytes: rawMp4,
      privateKey: keyPair.privateKey,
      signatureAlg: 'ECDSA-P256',
      pipelineStageHistory: VALID_POST_FFMPEG_HISTORY,
      title: 'Parser Differential Defense',
      instanceId: 'urn:uuid:00000000-0000-4000-8000-000000000005',
      productionMode: 'hybrid_real_ui_ai_hook',
      componentModelLineage: [],
    });

    // Append a second copy of the C2PA uuid box to simulate dual-manifest smuggling
    const uuidSlice = signed.signedMp4Bytes.subarray(signed.uuidBoxOffset);
    const duplicateUuidMp4 = new Uint8Array(signed.signedMp4Bytes.byteLength + uuidSlice.byteLength);
    duplicateUuidMp4.set(signed.signedMp4Bytes, 0);
    duplicateUuidMp4.set(uuidSlice, signed.signedMp4Bytes.byteLength);

    const dupResult = await verifyMp4C2paContentCredentials(duplicateUuidMp4, keyPair.publicKey);
    expect(dupResult.valid).toBe(false);
    expect(dupResult.reason).toBe('C2PA_PAYLOAD_CORRUPT');

    // Append 1 trailing garbage byte inside the uuid box and update its box size header
    const extendedUuidMp4 = new Uint8Array(signed.signedMp4Bytes.byteLength + 1);
    extendedUuidMp4.set(signed.signedMp4Bytes, 0);
    extendedUuidMp4[extendedUuidMp4.byteLength - 1] = 0x20;
    const view = new DataView(extendedUuidMp4.buffer);
    view.setUint32(signed.uuidBoxOffset, signed.uuidBoxSize + 1, false);

    const trailingResult = await verifyMp4C2paContentCredentials(extendedUuidMp4, keyPair.publicKey);
    expect(trailingResult.valid).toBe(false);
    expect(trailingResult.reason).toBe('C2PA_PAYLOAD_CORRUPT');
  });

  it('rejects verification with a mismatched public key', async () => {
    const signerKeys = await generateEcdsaP256KeyPair();
    const wrongKeys = await generateEcdsaP256KeyPair();
    const rawMp4 = buildMinimalValidMp4Fixture();

    const signed = await signMp4WithC2paContentCredentials({
      mp4Bytes: rawMp4,
      privateKey: signerKeys.privateKey,
      signatureAlg: 'ECDSA-P256',
      pipelineStageHistory: VALID_POST_FFMPEG_HISTORY,
      title: 'Wrong Key Test',
      instanceId: 'urn:uuid:00000000-0000-4000-8000-000000000004',
      productionMode: 'hybrid_real_ui_ai_hook',
      componentModelLineage: [],
    });

    const verifyWrongKey = await verifyMp4C2paContentCredentials(
      signed.signedMp4Bytes,
      wrongKeys.publicKey,
    );
    expect(verifyWrongKey.valid).toBe(false);
    expect(verifyWrongKey.reason).toBe('C2PA_SIGNATURE_VERIFICATION_FAILED');
  });
});

describe('Platform AI Label Matrix (Dec-2026/2027 + EU AI Act Art. 50)', () => {
  it('maps Meta, TikTok, YouTube Shorts, LinkedIn B2B, and EU AI Act Art. 50(2)/50(4) deterministically', () => {
    expect(PLATFORM_AI_LABEL_MATRIX.tiktok.apiDisclosureField).toBe('post_info.is_aigc');
    expect(PLATFORM_AI_LABEL_MATRIX.youtube_shorts.apiDisclosureField).toBe(
      'status.containsSyntheticMedia',
    );

    const hybridNoAvatarPlan = resolvePlatformAiDisclosurePlan({
      productionMode: 'hybrid_real_ui_ai_hook',
      hasSyntheticAvatar: false,
      targetPlatforms: ['meta_instagram', 'tiktok', 'youtube_shorts', 'linkedin_b2b'],
      targetJurisdictions: ['US', 'EU'],
    });

    expect(hybridNoAvatarPlan.c2paDigitalSourceType).toContain('compositeWithTrainedAlgorithmicMedia');
    expect(hybridNoAvatarPlan.euAiActArt50.applies).toBe(true);
    expect(hybridNoAvatarPlan.euAiActArt50.article50_2_machineReadableC2paRequired).toBe(true);
    expect(hybridNoAvatarPlan.euAiActArt50.article50_4_visibleSyntheticAvatarDisclosureRequired).toBe(
      false,
    );

    const metaDirective = hybridNoAvatarPlan.directives.find((d) => d.platform === 'meta_instagram');
    expect(metaDirective?.hybridExemptionApplied).toBe(true);
    expect(metaDirective?.requiresPlatformLabel).toBe(false);

    const tiktokDirective = hybridNoAvatarPlan.directives.find((d) => d.platform === 'tiktok');
    expect(tiktokDirective?.apiPayloadFragment).toEqual({ post_info: { is_aigc: true } });

    const ytDirective = hybridNoAvatarPlan.directives.find((d) => d.platform === 'youtube_shorts');
    expect(ytDirective?.apiPayloadFragment).toEqual({ status: { containsSyntheticMedia: true } });

    const fullAiAvatarPlan = resolvePlatformAiDisclosurePlan({
      productionMode: 'full_ai_generated',
      hasSyntheticAvatar: true,
      targetPlatforms: ['meta_facebook'],
      targetJurisdictions: ['EU'],
    });
    expect(fullAiAvatarPlan.c2paDigitalSourceType).toContain('trainedAlgorithmicMedia');
    expect(fullAiAvatarPlan.euAiActArt50.article50_4_visibleSyntheticAvatarDisclosureRequired).toBe(true);
    expect(fullAiAvatarPlan.directives[0]?.requiresPlatformLabel).toBe(true);
    expect(fullAiAvatarPlan.directives[0]?.hybridExemptionApplied).toBe(false);
  });
});
