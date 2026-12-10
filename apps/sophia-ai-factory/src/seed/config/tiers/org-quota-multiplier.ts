import { Tier } from '@/seed/types';
import { UNIFIED_TIERS } from '@/seed/config/tiers/unified-limits';

export interface OrgQuota {
  missions: number;
  credentials: number;
  members: number;
  webhooks: number;
  apiKeys: number;
}

export const ORG_QUOTA_MULTIPLIER: Record<Tier, number> = {
  BASIC: 1,
  PREMIUM: 3,
  ENTERPRISE: 10,
  MASTER: 100,
};

const DEFAULT_RESOURCE_QUOTAS: Record<Tier, { credentials: number; webhooks: number; apiKeys: number }> = {
  BASIC: { credentials: 2, webhooks: 1, apiKeys: 2 },
  PREMIUM: { credentials: 6, webhooks: 3, apiKeys: 10 },
  ENTERPRISE: { credentials: 20, webhooks: 10, apiKeys: 50 },
  MASTER: { credentials: 100, webhooks: 100, apiKeys: 999 },
};

export function getOrgQuota(tier: Tier, _userCount?: number): OrgQuota {
  const base = UNIFIED_TIERS[tier];
  const multiplier = ORG_QUOTA_MULTIPLIER[tier];
  const defaults = DEFAULT_RESOURCE_QUOTAS[tier];
  return {
    missions: base.campaignsPerMonth * multiplier,
    members: base.teamMembers * multiplier,
    // Defaults for resources without explicit per-user limits:
    credentials: defaults.credentials,
    webhooks: base.webhooks ? defaults.webhooks : 0,
    apiKeys: defaults.apiKeys,
  };
}
