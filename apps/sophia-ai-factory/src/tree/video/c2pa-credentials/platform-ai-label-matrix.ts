/**
 * @module tree/video/c2pa-credentials/platform-ai-label-matrix
 * Deterministic Dec-2026 / 2027 Platform AI Disclosure & EU AI Act Art. 50(2)/50(4) mapper
 * for Meta (Instagram/Facebook), TikTok, YouTube Shorts, and LinkedIn B2B.
 */

import type { C2paDigitalSourceType, C2paProductionMode } from './c2pa-jumbf-mp4-signer';

export type DistributionPlatformId =
  | 'meta_instagram'
  | 'meta_facebook'
  | 'tiktok'
  | 'youtube_shorts'
  | 'linkedin_b2b';

export interface PlatformAiLabelRule {
  platform: DistributionPlatformId;
  policyEffectiveWindow: string;
  apiDisclosureField: string;
  c2paAutoDetectionSupported: boolean;
  hybridRealUiExemptionEligible: boolean;
  notes: string;
}

export const PLATFORM_AI_LABEL_MATRIX: Readonly<Record<DistributionPlatformId, PlatformAiLabelRule>> = {
  meta_instagram: {
    platform: 'meta_instagram',
    policyEffectiveWindow: 'Dec-2026 / 2027 Meta AI Info Policy',
    apiDisclosureField: 'ai_info',
    c2paAutoDetectionSupported: true,
    hybridRealUiExemptionEligible: true,
    notes:
      'Applies "AI info" label when C2PA trainedAlgorithmicMedia is detected; real-UI SaaS screen recordings with non-deceptive hybrid edit overlays qualify for compositeWithTrainedAlgorithmicMedia distinction.',
  },
  meta_facebook: {
    platform: 'meta_facebook',
    policyEffectiveWindow: 'Dec-2026 / 2027 Meta AI Info Policy',
    apiDisclosureField: 'ai_info',
    c2paAutoDetectionSupported: true,
    hybridRealUiExemptionEligible: true,
    notes:
      'Mirrors Instagram AI Info provenance enforcement; preserves C2PA uuid box only when uploaded without intermediate re-muxing.',
  },
  tiktok: {
    platform: 'tiktok',
    policyEffectiveWindow: 'Dec-2026 / 2027 TikTok AIGC Content Posting API',
    apiDisclosureField: 'post_info.is_aigc',
    c2paAutoDetectionSupported: true,
    hybridRealUiExemptionEligible: false,
    notes:
      'Requires explicit post_info.is_aigc: true on synthetic creator/avatar clips and auto-reads C2PA Content Credentials JUMBF uuid boxes.',
  },
  youtube_shorts: {
    platform: 'youtube_shorts',
    policyEffectiveWindow: 'Dec-2026 / 2027 YouTube Data API v3 Altered/Synthetic Policy',
    apiDisclosureField: 'status.containsSyntheticMedia',
    c2paAutoDetectionSupported: true,
    hybridRealUiExemptionEligible: false,
    notes:
      'Requires status.containsSyntheticMedia: true when realistic AI avatars or synthetic voices are present.',
  },
  linkedin_b2b: {
    platform: 'linkedin_b2b',
    policyEffectiveWindow: '2026-2027 LinkedIn Content Credentials (C2PA Cr Badge)',
    apiDisclosureField: 'c2pa_jumbf_uuid_preserved',
    c2paAutoDetectionSupported: true,
    hybridRealUiExemptionEligible: true,
    notes:
      'Displays interactive C2PA "Cr" provenance badge on B2B SaaS walkthroughs when MP4 uuid box remains intact post-FFmpeg.',
  },
};

export interface PlatformAiDisclosureInput {
  productionMode: C2paProductionMode;
  hasSyntheticAvatar: boolean;
  targetPlatforms: readonly DistributionPlatformId[];
  targetJurisdictions?: readonly string[];
}

export interface PlatformDisclosureDirective {
  platform: DistributionPlatformId;
  requiresPlatformLabel: boolean;
  apiPayloadFragment: Record<string, unknown>;
  hybridExemptionApplied: boolean;
  rationale: string;
}

export interface PlatformAiDisclosurePlan {
  c2paDigitalSourceType: C2paDigitalSourceType;
  euAiActArt50: {
    applies: boolean;
    article50_2_machineReadableC2paRequired: boolean;
    article50_4_visibleSyntheticAvatarDisclosureRequired: boolean;
  };
  directives: PlatformDisclosureDirective[];
}

export function resolvePlatformAiDisclosurePlan(
  input: PlatformAiDisclosureInput,
): PlatformAiDisclosurePlan {
  const isHybrid = input.productionMode === 'hybrid_real_ui_ai_hook';
  const c2paDigitalSourceType: C2paDigitalSourceType = isHybrid
    ? 'http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia'
    : 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia';

  const jurisdictions = (input.targetJurisdictions ?? ['US', 'EU']).map((j) => j.toUpperCase());
  const euApplies = jurisdictions.includes('EU') || jurisdictions.includes('EEA');

  const directives: PlatformDisclosureDirective[] = input.targetPlatforms.map((platform) => {
    if (platform === 'meta_instagram' || platform === 'meta_facebook') {
      const hybridExemptionApplied = isHybrid && !input.hasSyntheticAvatar;
      return {
        platform,
        requiresPlatformLabel: !hybridExemptionApplied,
        apiPayloadFragment: hybridExemptionApplied
          ? { ai_info: { label_mode: 'composite_real_ui_exempt', has_synthetic_person: false } }
          : { ai_info: { label_mode: 'ai_generated_disclosure', has_synthetic_person: input.hasSyntheticAvatar } },
        hybridExemptionApplied,
        rationale: hybridExemptionApplied
          ? 'Real SaaS UI screen capture without photorealistic synthetic avatar qualifies for Meta hybrid real-UI exemption while keeping C2PA composite provenance.'
          : 'Photorealistic AI avatar or full-AI footage requires Meta ai_info disclosure alongside C2PA JUMBF box.',
      };
    }

    if (platform === 'tiktok') {
      return {
        platform,
        requiresPlatformLabel: true,
        apiPayloadFragment: { post_info: { is_aigc: true } },
        hybridExemptionApplied: false,
        rationale: 'TikTok Content Posting API requires post_info.is_aigc: true for AI-assisted commercial clips.',
      };
    }

    if (platform === 'youtube_shorts') {
      return {
        platform,
        requiresPlatformLabel: true,
        apiPayloadFragment: { status: { containsSyntheticMedia: true } },
        hybridExemptionApplied: false,
        rationale: 'YouTube Data API v3 requires status.containsSyntheticMedia: true for altered/synthetic media.',
      };
    }

    return {
      platform: 'linkedin_b2b',
      requiresPlatformLabel: input.hasSyntheticAvatar || !isHybrid,
      apiPayloadFragment: {
        c2pa_jumbf_uuid_preserved: true,
        disclosure_caption_tag: input.hasSyntheticAvatar ? '[AI Presenter · Live SaaS Demo]' : '[Live SaaS Demo]',
      },
      hybridExemptionApplied: isHybrid && !input.hasSyntheticAvatar,
      rationale: 'LinkedIn surfaces native C2PA Cr badge from the post-FFmpeg MP4 uuid box.',
    };
  });

  return {
    c2paDigitalSourceType,
    euAiActArt50: {
      applies: euApplies,
      article50_2_machineReadableC2paRequired: true,
      article50_4_visibleSyntheticAvatarDisclosureRequired: input.hasSyntheticAvatar,
    },
    directives,
  };
}
