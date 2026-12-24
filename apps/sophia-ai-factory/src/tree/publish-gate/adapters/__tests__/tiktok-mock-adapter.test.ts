import { describe, it, expect } from 'vitest';
import type { PreflightContext, MockExecutionContext } from '../../platform-adapter';
import { tiktokMockAdapter } from '../tiktok-mock-adapter';

function makePayload(
  overrides: {
    destinationAccountId?: string;
    mediaDurationSec?: number;
    tiktok?: Partial<NonNullable<PreflightContext['payload']['compliance']['tiktok']>> | null;
  } = {},
): PreflightContext['payload'] {
  const baseTiktok = {
    privacyLevel: 'PUBLIC_TO_EVERYONE' as const,
    useDraftInboxFallback: false,
    commercialContentToggle: false,
    brandOrganicToggle: false,
    brandContentToggle: false,
    isAigc: true,
    musicUsageConfirmed: true,
    brandedContentPolicyConfirmed: true,
    allowComment: true,
    allowDuet: true,
    allowStitch: true,
  };
  return {
    campaignId: 'cmp_tt_1',
    mediaArtifactId: 'asset_tt_1',
    mediaContentDigest: 'sha256:tt_asset_1',
    mediaDurationSec: overrides.mediaDurationSec ?? 60,
    platform: 'tiktok',
    destinationAccountId: overrides.destinationAccountId ?? 'tt_audited_creator',
    destinationAccountHandle: '@tt_creator',
    caption: 'Test TikTok',
    payloadVersion: 1,
    publicationMode: 'MOCK_ONLY',
    compliance: {
      aiSyntheticDisclosure: true,
      commercialDisclosure: false,
      tiktok: overrides.tiktok === null ? undefined : { ...baseTiktok, ...overrides.tiktok },
    },
  };
}

describe('tiktokMockAdapter.preflight', () => {
  it('passes for audited creator with valid compliance fields', () => {
    const res = tiktokMockAdapter.preflight({ payload: makePayload() });
    expect(res.passed).toBe(true);
    expect(res.snapshot.isAuditedApp).toBe(true);
    expect(res.snapshot.capabilityStatus).toBe('SUPPORTED');
    expect(res.snapshot.requiredScopes).toEqual(['video.publish']);
  });

  it('fails closed when creator_info is unavailable', () => {
    const res = tiktokMockAdapter.preflight({
      payload: makePayload(),
      failureInjection: 'creator_info_unavailable',
    });
    expect(res.passed).toBe(false);
    expect(res.snapshot.capabilityStatus).toBe('RESTRICTED');
    expect(res.blockReasons[0]).toContain('TIKTOK_CREATOR_INFO_UNAVAILABLE:');
  });

  it('blocks when tiktok compliance fields are missing', () => {
    const res = tiktokMockAdapter.preflight({ payload: makePayload({ tiktok: null }) });
    expect(res.passed).toBe(false);
    expect(res.blockReasons).toContain('TIKTOK_COMPLIANCE_FIELDS_REQUIRED');
  });

  it('enforces unaudited self-only restriction, draft inbox fallback, duration, and disclosure rules', () => {
    const unauditedPublic = tiktokMockAdapter.preflight({
      payload: makePayload({
        destinationAccountId: 'tt_unaudited_creator',
        mediaDurationSec: 999,
        tiktok: {
          privacyLevel: 'PUBLIC_TO_EVERYONE',
          commercialContentToggle: true,
          brandOrganicToggle: false,
          brandContentToggle: false,
          musicUsageConfirmed: false,
        },
      }),
    });
    expect(unauditedPublic.passed).toBe(false);
    expect(unauditedPublic.warnings).toContain('TIKTOK_UNAUDITED_APP_SELF_ONLY_OR_DRAFT_ONLY');
    expect(unauditedPublic.blockReasons).toEqual(
      expect.arrayContaining([
        'TIKTOK_UNAUDITED_CLIENT_CAN_ONLY_POST_TO_PRIVATE_ACCOUNTS',
        'TIKTOK_VIDEO_DURATION_EXCEEDS_CREATOR_MAX',
        'TIKTOK_COMMERCIAL_DISCLOSURE_OPTION_REQUIRED',
        'TIKTOK_MUSIC_USAGE_CONFIRMATION_REQUIRED',
      ]),
    );

    const nullPrivacy = tiktokMockAdapter.preflight({
      payload: makePayload({ tiktok: { privacyLevel: null } }),
    });
    expect(nullPrivacy.blockReasons).toContain('TIKTOK_PRIVACY_EXPLICIT_SELECTION_REQUIRED');

    const brandedSelfOnly = tiktokMockAdapter.preflight({
      payload: makePayload({
        tiktok: {
          privacyLevel: 'SELF_ONLY',
          brandContentToggle: true,
          brandedContentPolicyConfirmed: false,
          useDraftInboxFallback: true,
        },
      }),
    });
    expect(brandedSelfOnly.snapshot.requiredScopes).toEqual(['video.upload']);
    expect(brandedSelfOnly.blockReasons).toEqual(
      expect.arrayContaining([
        'TIKTOK_BRANDED_CONTENT_FORBIDDEN_WITH_SELF_ONLY',
        'TIKTOK_BRANDED_CONTENT_POLICY_CONFIRMATION_REQUIRED',
      ]),
    );
  });
});

describe('tiktokMockAdapter.executeMock', () => {
  const preflight = tiktokMockAdapter.preflight({ payload: makePayload() });
  const baseCtx: MockExecutionContext = {
    requestId: 'req_tt_1',
    orgId: 'org_1',
    payload: makePayload(),
    payloadDigestSha256: 'b'.repeat(64),
    executionClaimId: 'claim_tt_1',
    snapshot: preflight.snapshot,
    nowIso: '2026-12-11T00:00:00.000Z',
  };

  it('handles Direct Post, draft inbox fallback, and all failure injection modes', () => {
    const direct = tiktokMockAdapter.executeMock(baseCtx);
    expect(direct.simulatedStatus).toBe('SIMULATED_PUBLISHED');
    expect(direct.message).toContain('Direct Post');

    const draft = tiktokMockAdapter.executeMock({
      ...baseCtx,
      payload: makePayload({ tiktok: { useDraftInboxFallback: true } }),
    });
    expect(draft.draftInboxRouted).toBe(true);
    expect(draft.message).toContain('draft inbox');

    const timeout = tiktokMockAdapter.executeMock({ ...baseCtx, failureInjection: 'timeout_uncertain' });
    expect(timeout.simulatedStatus).toBe('RECONCILIATION_REQUIRED');

    const unaudited = tiktokMockAdapter.executeMock({ ...baseCtx, failureInjection: 'unaudited_self_only' });
    expect(unaudited.simulatedStatus).toBe('SIMULATED_FAILED');
    expect(unaudited.errorCode).toBe('unaudited_client_can_only_post_to_private_accounts');

    const rateLimit = tiktokMockAdapter.executeMock({ ...baseCtx, failureInjection: 'rate_limit_429' });
    expect(rateLimit.simulatedStatus).toBe('SIMULATED_FAILED');
    expect(rateLimit.errorCode).toBe('rate_limit_exceeded');
  });
});
