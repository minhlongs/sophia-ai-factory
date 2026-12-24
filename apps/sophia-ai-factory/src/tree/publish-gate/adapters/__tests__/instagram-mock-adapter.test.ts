import { describe, it, expect } from 'vitest';
import type { PreflightContext, MockExecutionContext } from '../../platform-adapter';
import { instagramMockAdapter } from '../instagram-mock-adapter';

function makePayload(
  igOverrides?: Partial<NonNullable<PreflightContext['payload']['compliance']['instagram']>> | null,
): PreflightContext['payload'] {
  return {
    campaignId: 'cmp_1',
    mediaArtifactId: 'asset_1',
    mediaContentDigest: 'sha256:ig_asset_1',
    mediaDurationSec: 30,
    platform: 'instagram',
    destinationAccountId: 'ig_acct_1',
    destinationAccountHandle: '@ig_creator',
    caption: 'Test Reel',
    payloadVersion: 1,
    publicationMode: 'MOCK_ONLY',
    compliance: {
      aiSyntheticDisclosure: true,
      commercialDisclosure: false,
      ...(igOverrides === null
        ? {}
        : {
            instagram: {
              accountType: 'BUSINESS',
              loginProvider: 'facebook_login',
              containerReady: true,
              isPaidPartnership: false,
              brandedContentSponsorIds: [],
              isCloseFriendsOnly: false,
              ...igOverrides,
            },
          }),
    },
  };
}

describe('instagramMockAdapter.preflight', () => {
  it('passes for valid BUSINESS account with facebook_login and instagram_login scopes', () => {
    const resFb = instagramMockAdapter.preflight({ payload: makePayload() });
    expect(resFb.passed).toBe(true);
    expect(resFb.blockReasons).toEqual([]);
    expect(resFb.snapshot.requiredScopes).toContain('pages_read_engagement');

    const resIg = instagramMockAdapter.preflight({
      payload: makePayload({ loginProvider: 'instagram_login' }),
      verifiedDate: '2026-12-01',
    });
    expect(resIg.passed).toBe(true);
    expect(resIg.snapshot.verifiedDate).toBe('2026-12-01');
    expect(resIg.snapshot.requiredScopes).toContain('instagram_business_content_publish');
  });

  it('blocks when instagram compliance fields are missing', () => {
    const payload = makePayload(null);
    const res = instagramMockAdapter.preflight({ payload });
    expect(res.passed).toBe(false);
    expect(res.blockReasons).toContain('INSTAGRAM_COMPLIANCE_FIELDS_REQUIRED');
  });

  it('blocks PERSONAL accounts, unready container, and rate_limit_429', () => {
    const res = instagramMockAdapter.preflight({
      payload: makePayload({ accountType: 'PERSONAL', containerReady: false }),
      failureInjection: 'rate_limit_429',
    });
    expect(res.passed).toBe(false);
    expect(res.snapshot.capabilityStatus).toBe('UNSUPPORTED');
    expect(res.snapshot.dailyPublishUsed).toBe(50);
    expect(res.blockReasons).toEqual(
      expect.arrayContaining([
        'INSTAGRAM_PROFESSIONAL_ACCOUNT_REQUIRED',
        'INSTAGRAM_MEDIA_CONTAINER_NOT_READY',
        'INSTAGRAM_24H_PUBLISH_CAP_EXHAUSTED',
      ]),
    );
  });

  it('enforces all branded content invariants', () => {
    const res = instagramMockAdapter.preflight({
      payload: makePayload({
        isPaidPartnership: true,
        loginProvider: 'instagram_login',
        brandedContentSponsorIds: ['ig_acct_1', 'sponsor_2', 'sponsor_3'],
        isCloseFriendsOnly: true,
      }),
    });
    expect(res.passed).toBe(false);
    expect(res.blockReasons).toEqual(
      expect.arrayContaining([
        'INSTAGRAM_BRANDED_CONTENT_REQUIRES_FACEBOOK_LOGIN',
        'INSTAGRAM_BRANDED_CONTENT_MAX_TWO_SPONSORS',
        'INSTAGRAM_BRANDED_CONTENT_SELF_TAG_FORBIDDEN',
        'INSTAGRAM_BRANDED_CONTENT_CLOSE_FRIENDS_FORBIDDEN',
      ]),
    );
  });
});

describe('instagramMockAdapter.executeMock', () => {
  const preflight = instagramMockAdapter.preflight({ payload: makePayload() });
  const baseCtx: MockExecutionContext = {
    requestId: 'req_1',
    orgId: 'org_1',
    payload: makePayload(),
    payloadDigestSha256: 'a'.repeat(64),
    executionClaimId: 'claim_1',
    snapshot: preflight.snapshot,
    nowIso: '2026-12-11T00:00:00.000Z',
  };

  it('returns SIMULATED_PUBLISHED on happy path and handles all failure injections', () => {
    const ok = instagramMockAdapter.executeMock(baseCtx);
    expect(ok.simulatedStatus).toBe('SIMULATED_PUBLISHED');
    expect(ok.errorCode).toBeNull();

    const timeout = instagramMockAdapter.executeMock({ ...baseCtx, failureInjection: 'timeout_uncertain' });
    expect(timeout.simulatedStatus).toBe('RECONCILIATION_REQUIRED');

    const containerErr = instagramMockAdapter.executeMock({ ...baseCtx, failureInjection: 'container_error' });
    expect(containerErr.simulatedStatus).toBe('SIMULATED_FAILED');
    expect(containerErr.errorCode).toBe('IG_CONTAINER_ERROR');

    const rateLimit = instagramMockAdapter.executeMock({ ...baseCtx, failureInjection: 'rate_limit_429' });
    expect(rateLimit.simulatedStatus).toBe('SIMULATED_FAILED');
    expect(rateLimit.errorCode).toBe('IG_PUBLISHING_LIMIT_REACHED');
  });
});
