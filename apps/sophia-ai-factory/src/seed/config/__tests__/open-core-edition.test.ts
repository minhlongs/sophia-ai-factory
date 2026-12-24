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
