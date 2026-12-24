/**
 * Tier display content for handover documents and emails.
 * Extracted from handover-doc-generator for file size compliance.
 * @module lib/handover/handover-tier-content
 */

import type { Tier } from '@/seed/types';
import { UNIFIED_TIERS } from '@/seed/config/tiers';

function formatUsd(value: number): string {
  return `$${value.toLocaleString('en-US')}`;
}

function formatTierPrice(tier: Tier): string {
  const config = UNIFIED_TIERS[tier];
  return config.billingType === 'lifetime'
    ? `${formatUsd(config.price)} one-time`
    : `${formatUsd(config.price)}/mo`;
}

function formatBillingTerm(tier: Tier): string {
  return UNIFIED_TIERS[tier].billingType === 'lifetime'
    ? 'One-time, lifetime access'
    : 'Monthly, auto-renew';
}

export const TIER_PRICES: Record<Tier, string> = {
  BASIC: formatTierPrice('BASIC'),
  PREMIUM: formatTierPrice('PREMIUM'),
  ENTERPRISE: formatTierPrice('ENTERPRISE'),
  MASTER: formatTierPrice('MASTER'),
};

export const TIER_BILLING_TERMS: Record<Tier, string> = {
  BASIC: formatBillingTerm('BASIC'),
  PREMIUM: formatBillingTerm('PREMIUM'),
  ENTERPRISE: formatBillingTerm('ENTERPRISE'),
  MASTER: formatBillingTerm('MASTER'),
};

export const TIER_FEATURES: Record<Tier, string[]> = {
  BASIC: [
    '1,000 MCU/month',
    'Multi-Tenant BYOK ZAi SaaS Deal Radar (20+ PRIORITY deals, 7-day D1 cache)',
    'BYOK Spoken UGC Scripts & $0.00 Miếu Toán 90-Day Pre-Gate',
    'Composite Sub-ID Shortlinks & 10-Network S2S Ledger',
    'Email support (48h SLA)',
  ],
  PREMIUM: [
    '5,000 MCU/month',
    '1-Key $10 FAL_KEY Node-in-Node -60% BYOK Video Engine (Probe ~$0.12–$0.19, Chinese KOL Hybrid Kling AI Avatar v2 / OmniHuman v2 ~$0.32–$0.45, Motion Pro ~$0.45–$0.68)',
    'Full 8-Node De-AI KOL Video Factory (Kling Avatar v2, OmniHuman v2, MiniMax Speech-02 Turbo, Veo 3.1 Fast + optional HeyGen Avatar IV override)',
    '1-Click 60fps Browser WebCodecs Master Finisher, Day-2 60/40 Hook Bandit & PinnedCommentCopyCard',
    'Auto-Publish via YouTube OAuth & 2 KB Social Relay',
    'All BASIC features',
  ],
  ENTERPRISE: [
    '20,000 MCU/month',
    'Multi-Persona KOL Fleet, Isolated ZAi Workspace CRM & /c/[slug] GEO Hubs',
    'Priority Inngest Queue & Team RBAC',
    'Priority support (12h SLA)',
    'All PREMIUM features',
  ],
  MASTER: [
    '100,000 MCU/month',
    'Local-First ZAi Workstation CLI (zai + 127.0.0.1:4310 SQLite WAL 140+ SaaS Dashboard)',
    'Sovereign White-Label Factory & Custom Domains',
    'Pure-Data Zero-COGS BYOK + BYOS R2 Ownership',
    'VIP Direct Priority Support (4h SLA)',
    'All ENTERPRISE features',
  ],
};

export const TIER_SUPPORT_SLA: Record<Tier, string> = {
  BASIC: '48 hours',
  PREMIUM: '24 hours',
  ENTERPRISE: '12 hours',
  MASTER: '4 hours',
};

export const TIER_CONCURRENT_RUNS: Record<Tier, string> = {
  BASIC: '1 at a time',
  PREMIUM: 'Up to 3 simultaneously',
  ENTERPRISE: 'Unlimited parallel runs',
  MASTER: 'Unlimited parallel runs',
};
