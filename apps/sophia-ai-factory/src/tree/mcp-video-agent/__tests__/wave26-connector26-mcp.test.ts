import { describe, expect, it } from 'vitest';
import {
  C2PA_JUMBF_UUID_HEX,
  MCP_TOOL_DESCRIPTORS,
  SOPHIA_MCP_TOOL_NAMES,
  executeSophiaMcpToolAsync,
} from '../index';

describe('Connector 26: Sophia Cloud /api/mcp (18 tools) + Campaign Pack Wave-26 Metadata', () => {
  it('registers 18 Sophia MCP tools including VLM 5-pass QA critic, Post-FFmpeg C2PA signer, BYOK balance check, social channel readiness, and MASTER 347 policy ledger sync', () => {
    expect(SOPHIA_MCP_TOOL_NAMES).toHaveLength(18);
    expect(MCP_TOOL_DESCRIPTORS).toHaveLength(18);
    expect(SOPHIA_MCP_TOOL_NAMES).toContain('sophia_run_vlm_5pass_qa_critic');
    expect(SOPHIA_MCP_TOOL_NAMES).toContain('sophia_sign_c2pa_mp4_credentials');
    expect(SOPHIA_MCP_TOOL_NAMES).toContain('sophia_check_byok_balance');
    expect(SOPHIA_MCP_TOOL_NAMES).toContain('sophia_check_social_channel_readiness');
    expect(SOPHIA_MCP_TOOL_NAMES).toContain('sophia_sync_master_347_policy_ledger');
  });

  it('executes sophia_run_vlm_5pass_qa_critic and isolates defective scenes for targeted reroll', async () => {
    const res = await executeSophiaMcpToolAsync(
      'sophia_run_vlm_5pass_qa_critic',
      {
        presenterMode: 'ai_avatar',
        targetPlatform: 'tiktok',
        scenes: [
          {
            sceneId: 'scene_01_healthy',
            frameUrls: ['https://cdn.example.com/frame1.jpg'],
            startMs: 0,
            endMs: 4000,
            audioLipSyncDeltaMs: 30,
            handAnomalyScore: 0.05,
            uiTextLegibilityScore: 95,
            captionBottomMarginPct: 26,
            captionRightMarginPct: 16,
            hasAdDisclosure: true,
          },
          {
            sceneId: 'scene_02_broken_lipsync',
            frameUrls: ['https://cdn.example.com/frame2.jpg'],
            startMs: 4000,
            endMs: 8000,
            audioLipSyncDeltaMs: 240,
            handAnomalyScore: 0.05,
            uiTextLegibilityScore: 92,
            captionBottomMarginPct: 25,
            captionRightMarginPct: 15,
            hasAdDisclosure: true,
          },
        ],
      },
      { ownerId: 'owner_test_wave26' },
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      const data = res.data as {
        isolatedPromptCount: number;
        targetedRerollSceneIds: string[];
        healthySceneIds: string[];
      };
      expect(data.isolatedPromptCount).toBe(5);
      expect(data.targetedRerollSceneIds).toContain('scene_02_broken_lipsync');
      expect(data.healthySceneIds).toContain('scene_01_healthy');
    }
  });

  it('enforces post_ffmpeg_final ordering on sophia_sign_c2pa_mp4_credentials and signs with ES384', async () => {
    const digest = 'a'.repeat(64);
    const blocked = await executeSophiaMcpToolAsync(
      'sophia_sign_c2pa_mp4_credentials',
      {
        assetId: 'vid_001',
        assetSha256: digest,
        pipelineStage: 'pre_ffmpeg_raw',
        aiModelsUsed: ['eleven_v4_turbo', 'kling_4_0'],
      },
      { ownerId: 'owner_test_wave26' },
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.message).toContain('C2PA_ORDERING_VIOLATION_MUST_RUN_AFTER_FFMPEG');
    }

    const signed = await executeSophiaMcpToolAsync(
      'sophia_sign_c2pa_mp4_credentials',
      {
        assetId: 'vid_001',
        assetSha256: digest,
        pipelineStage: 'post_ffmpeg_final',
        aiModelsUsed: ['eleven_v4_turbo', 'kling_4_0'],
        targetPlatforms: ['tiktok', 'youtube_shorts', 'linkedin_b2b'],
      },
      { ownerId: 'owner_test_wave26' },
    );
    expect(signed.ok).toBe(true);
    if (signed.ok) {
      const data = signed.data as {
        jumbfUuid: string;
        signingAlgorithm: string;
        signatureB64Url: string;
        postFfmpegInvariantVerified: boolean;
        platformAiLabelMatrix: Array<{ platform: string }>;
      };
      expect(data.jumbfUuid).toBe(C2PA_JUMBF_UUID_HEX);
      expect(data.signingAlgorithm).toBe('ES384');
      expect(data.signatureB64Url.length).toBeGreaterThan(20);
      expect(data.postFfmpegInvariantVerified).toBe(true);
      expect(data.platformAiLabelMatrix).toHaveLength(3);
    }
  });

  it('attaches b2bLinkedIn1x1Plan and deAiAudioAndC2paProfile to sophia_execute_marketing_campaign', async () => {
    const res = await executeSophiaMcpToolAsync(
      'sophia_execute_marketing_campaign',
      {
        campaignId: 'camp_wave26_b2b',
        brandName: 'OutreachGrid Enterprise',
        productUrl: 'https://outreachgrid.io',
        network: 'firstpromoter',
        humanApprovalProof: 'approvedBy=alexnguyen; approvedAt=2026-12-24T10:00:00Z',
        disclosureText: '#ad Affiliate partner link',
        verifiedClaims: [
          {
            claim: 'SOC2 Type II enterprise workflow governance with per-seat API and SSO',
            evidenceSha256: 'b'.repeat(64),
            sourceUrl: 'https://outreachgrid.io/pricing',
          },
        ],
        locale: 'en',
      },
      { ownerId: 'owner_test_wave26' },
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      const data = res.data as {
        b2bLinkedIn1x1Plan?: { exportCount: number };
        deAiAudioAndC2paProfile?: { roomToneBedDbfs: number; c2paJumbfUuid: string };
      };
      expect(data.b2bLinkedIn1x1Plan).toBeDefined();
      expect(data.deAiAudioAndC2paProfile?.roomToneBedDbfs).toBe(-36);
      expect(data.deAiAudioAndC2paProfile?.c2paJumbfUuid).toBe(C2PA_JUMBF_UUID_HEX);
    }
  });
});
