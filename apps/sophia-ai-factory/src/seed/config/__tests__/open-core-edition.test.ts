/**
 * Unit tests for Open-Core Manifest & Edition Resolver
 *
 * @module seed/config/__tests__/open-core-edition.test
 */

import { describe, expect, it } from 'vitest';
import { OPEN_CORE_FEATURES } from '../open-core-manifest';
import {
  evaluateFeatureGate,
  isCommercialFeatureEnabled,
  resolveSophiaEdition,
} from '../edition-config';

describe('Open-Core Manifest & Edition Resolver', () => {
  it('classifies all 14 canonical features across COMMUNITY, CLOUD_SAAS, and ENTERPRISE_MASTER', () => {
    const allFeatures = Object.values(OPEN_CORE_FEATURES);
    expect(allFeatures.length).toBe(14);

    const community = allFeatures.filter((f) => f.scope === 'COMMUNITY');
    const cloud = allFeatures.filter((f) => f.scope === 'CLOUD_SAAS');
    const enterprise = allFeatures.filter((f) => f.scope === 'ENTERPRISE_MASTER');

    expect(community.length).toBe(5);
    expect(cloud.length).toBe(4);
    expect(enterprise.length).toBe(5);
  });

  it('resolves community edition by default on localhost and rejects spoofed query/subdomain URLs', () => {
    expect(
      resolveSophiaEdition({
        sophiaEdition: '',
        appUrl: 'http://localhost:3000?ref=sophia-ai-factory.minhlong-rice.workers.dev',
        hasValidRaasLicense: false,
      }),
    ).toBe('community');

    expect(
      resolveSophiaEdition({
        sophiaEdition: '',
        appUrl: 'https://evil-sophia-ai-factory.minhlong-rice.workers.dev.attacker.com',
        hasValidRaasLicense: false,
      }),
    ).toBe('community');
  });

  it('does not grant enterprise edition when sophiaEdition="enterprise" lacks hasValidRaasLicense', () => {
    expect(
      resolveSophiaEdition({
        sophiaEdition: 'enterprise',
        appUrl: 'http://localhost:3000',
        hasValidRaasLicense: false,
      }),
    ).toBe('community');
  });

  it('resolves cloud edition automatically on official sophia-ai-factory.minhlong-rice.workers.dev domain', () => {
    expect(
      resolveSophiaEdition({
        sophiaEdition: '',
        appUrl: 'https://sophia-ai-factory.minhlong-rice.workers.dev/vi/dashboard',
      }),
    ).toBe('cloud');
  });

  it('resolves cloud edition on official aff.mekongmind.com custom domain and grants MASTER commercial gates', () => {
    expect(
      resolveSophiaEdition({
        sophiaEdition: '',
        appUrl: 'https://aff.mekongmind.com',
      }),
    ).toBe('cloud');

    expect(
      resolveSophiaEdition({
        sophiaEdition: '',
        appUrl: 'https://aff.mekongmind.com/vi/dashboard',
      }),
    ).toBe('cloud');

    const socialRelay = evaluateFeatureGate('managed_social_oauth_relay', {
      sophiaEdition: '',
      appUrl: 'https://aff.mekongmind.com/vi/dashboard',
      licensedTier: 'MASTER',
    });
    expect(socialRelay.activeEdition).toBe('cloud');
    expect(socialRelay.allowed).toBe(true);
    expect(socialRelay.reasonCode).toBe('MANAGED_CLOUD_ACTIVE');

    const masterSuite = evaluateFeatureGate('day1_master_handover_suite', {
      sophiaEdition: '',
      appUrl: 'https://aff.mekongmind.com',
      licensedTier: 'MASTER',
    });
    expect(masterSuite.activeEdition).toBe('cloud');
    expect(masterSuite.allowed).toBe(true);
    expect(masterSuite.reasonCode).toBe('MANAGED_CLOUD_ACTIVE');
  });

  it('rejects spoofed aff.mekongmind.com URLs and custom self-hosted domains with REQUIRES_CLOUD_SUBSCRIPTION', () => {
    const spoofedUrls = [
      'http://localhost:3000?ref=aff.mekongmind.com',
      'https://aff.mekongmind.com.attacker.com',
      'https://evil-aff.mekongmind.com',
      'https://custom.selfhost.io',
    ];

    for (const url of spoofedUrls) {
      expect(
        resolveSophiaEdition({
          sophiaEdition: '',
          appUrl: url,
          hasValidRaasLicense: false,
        }),
      ).toBe('community');

      const gate = evaluateFeatureGate('managed_social_oauth_relay', {
        sophiaEdition: '',
        appUrl: url,
        hasValidRaasLicense: false,
        licensedTier: 'MASTER',
      });
      expect(gate.activeEdition).toBe('community');
      expect(gate.allowed).toBe(false);
      expect(gate.reasonCode).toBe('REQUIRES_CLOUD_SUBSCRIPTION');
    }
  });

  it('falls back to APP_URL, BETTER_AUTH_URL, and exact HOSTNAME when appUrl is unset, rejecting spoofed HOSTNAME values', () => {
    const prevNextPublic = process.env.NEXT_PUBLIC_APP_URL;
    const prevAppUrl = process.env.APP_URL;
    const prevBetterAuth = process.env.BETTER_AUTH_URL;
    const prevHostname = process.env.HOSTNAME;

    try {
      delete process.env.NEXT_PUBLIC_APP_URL;
      delete process.env.APP_URL;
      delete process.env.BETTER_AUTH_URL;
      delete process.env.HOSTNAME;

      process.env.APP_URL = 'https://aff.mekongmind.com';
      expect(resolveSophiaEdition({ sophiaEdition: '' })).toBe('cloud');

      delete process.env.APP_URL;
      process.env.BETTER_AUTH_URL = 'https://aff.mekongmind.com';
      expect(resolveSophiaEdition({ sophiaEdition: '' })).toBe('cloud');

      delete process.env.BETTER_AUTH_URL;
      process.env.HOSTNAME = 'aff.mekongmind.com';
      expect(resolveSophiaEdition({ sophiaEdition: '' })).toBe('cloud');

      for (const badHost of [
        'aff.mekongmind.com/evil',
        'aff.mekongmind.com:443',
        'aff.mekongmind.com?x=1',
        'user@aff.mekongmind.com',
        '*.aff.mekongmind.com',
        'aff.mekongmind.com extra',
      ]) {
        process.env.HOSTNAME = badHost;
        expect(resolveSophiaEdition({ sophiaEdition: '' })).toBe('community');
      }
    } finally {
      if (prevNextPublic === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = prevNextPublic;
      if (prevAppUrl === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = prevAppUrl;
      if (prevBetterAuth === undefined) delete process.env.BETTER_AUTH_URL;
      else process.env.BETTER_AUTH_URL = prevBetterAuth;
      if (prevHostname === undefined) delete process.env.HOSTNAME;
      else process.env.HOSTNAME = prevHostname;
    }
  });

  it('resolves enterprise edition when a valid RaaS license is present', () => {
    expect(
      resolveSophiaEdition({
        sophiaEdition: 'community',
        appUrl: 'https://custom.agency.io',
        hasValidRaasLicense: true,
      }),
    ).toBe('enterprise');
  });

  it('allows COMMUNITY features in all editions including self-hosted community mode', () => {
    const gate = evaluateFeatureGate('byok_setup_wizard', {
      sophiaEdition: 'community',
      appUrl: 'http://localhost:3000',
    });
    expect(gate.allowed).toBe(true);
    expect(gate.reasonCode).toBe('OPEN_CORE_INCLUDED');
    expect(isCommercialFeatureEnabled('bilingual_ask_router', { sophiaEdition: 'community' })).toBe(
      true,
    );
  });

  it('fails closed when licensedTier is missing even on cloud or enterprise', () => {
    const cloudNoTier = evaluateFeatureGate('managed_social_oauth_relay', {
      sophiaEdition: 'cloud',
      appUrl: 'https://sophia-ai-factory.minhlong-rice.workers.dev',
    });
    expect(cloudNoTier.allowed).toBe(false);

    const enterpriseNoTier = evaluateFeatureGate('white_label_agency_portal', {
      sophiaEdition: 'enterprise',
      hasValidRaasLicense: true,
    });
    expect(enterpriseNoTier.allowed).toBe(false);
  });

  it('enforces licensedTier rank on both cloud and enterprise editions', () => {
    const basicAffiliate = evaluateFeatureGate('affiliate_attribution_payouts', {
      sophiaEdition: 'cloud',
      licensedTier: 'BASIC',
    });
    expect(basicAffiliate.allowed).toBe(true);
    expect(basicAffiliate.reasonCode).toBe('MANAGED_CLOUD_ACTIVE');

    const basicCloudGrowth = evaluateFeatureGate('growth_triad_bandit_kelly', {
      sophiaEdition: 'cloud',
      licensedTier: 'BASIC',
    });
    expect(basicCloudGrowth.allowed).toBe(false);

    const basicMasterAttempt = evaluateFeatureGate('day1_master_handover_suite', {
      sophiaEdition: 'enterprise',
      hasValidRaasLicense: true,
      licensedTier: 'BASIC',
    });
    expect(basicMasterAttempt.allowed).toBe(false);

    const masterAttempt = evaluateFeatureGate('day1_master_handover_suite', {
      sophiaEdition: 'enterprise',
      hasValidRaasLicense: true,
      licensedTier: 'MASTER',
    });
    expect(masterAttempt.allowed).toBe(true);
    expect(masterAttempt.reasonCode).toBe('ENTERPRISE_LICENSE_VERIFIED');
  });

  it('keeps the operator payout queue open-core and the customer payout program commercial', () => {
    const operatorQueue = OPEN_CORE_FEATURES.operator_affiliate_payout_admin;
    expect(operatorQueue.scope).toBe('COMMUNITY');
    expect(operatorQueue.licenseSpdx).toBe('Apache-2.0');
    expect(operatorQueue.modulePaths).toContain('src/app/api/admin/affiliate-payouts');

    const customerProgram = OPEN_CORE_FEATURES.affiliate_attribution_payouts;
    expect(customerProgram.scope).toBe('CLOUD_SAAS');
    expect(customerProgram.minPaidTier).toBe('BASIC');
    expect(customerProgram.modulePaths).not.toContain('src/app/api/admin/affiliate-payouts');
  });

  it('binds zai_sovereign_cli_mcp_core to Apache-2.0 Remote Black-Box MCP Adapter boundary and enforces tier gates', () => {
    const zaiCore = OPEN_CORE_FEATURES.zai_sovereign_cli_mcp_core;
    expect(zaiCore.scope).toBe('ENTERPRISE_MASTER');
    expect(zaiCore.licenseSpdx).toBe('LicenseRef-Remote-ZAi-BlackBox-MCP');
    expect(zaiCore.minPaidTier).toBe('ENTERPRISE');
    expect(zaiCore.modulePaths).toEqual(
      expect.arrayContaining([
        'src/tree/zai-bridge',
        'src/tree/mcp-video-agent',
        'src/tree/affiliate/zai-radar',
      ]),
    );
    expect(zaiCore.modulePaths).not.toContain('apps/zen-affiliate-intelligence');
    expect(zaiCore.modulePaths).not.toContain('apps/zai-edge-worker');

    expect(
      evaluateFeatureGate('zai_sovereign_cli_mcp_core', {
        sophiaEdition: 'community',
        appUrl: 'http://localhost:3000',
      }).allowed,
    ).toBe(false);

    expect(
      evaluateFeatureGate('zai_sovereign_cli_mcp_core', {
        sophiaEdition: 'cloud',
        licensedTier: 'PREMIUM',
      }).allowed,
    ).toBe(false);

    const enterpriseGate = evaluateFeatureGate('zai_sovereign_cli_mcp_core', {
      sophiaEdition: 'enterprise',
      hasValidRaasLicense: true,
      licensedTier: 'ENTERPRISE',
    });
    expect(enterpriseGate.allowed).toBe(true);
    expect(enterpriseGate.reasonCode).toBe('ENTERPRISE_LICENSE_VERIFIED');

    const masterGate = evaluateFeatureGate('zai_sovereign_cli_mcp_core', {
      sophiaEdition: 'enterprise',
      hasValidRaasLicense: true,
      licensedTier: 'MASTER',
    });
    expect(masterGate.allowed).toBe(true);
    expect(masterGate.reasonCode).toBe('ENTERPRISE_LICENSE_VERIFIED');
  });
});
