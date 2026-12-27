/**
 * Owned B2B SaaS Stack Vault Domain Engine.
 *
 * Pure domain logic (zero D1/network I/O):
 * 1. Work-Email & Disposable-Domain Classifier + B2B Corporate +10 Lead-Score Bonus
 * 2. Neutral B2B Editorial Surface Branding Resolver (Host-based Tenant Decoupling)
 * 3. Authoritative Server-Side ROI Re-Computation (Never trusts client-supplied leadScore)
 *
 * Layer: tree/affiliate/b2b-vault (imports seed & sibling tree only)
 * @module tree/affiliate/b2b-vault/b2b-stack-vault-engine
 */

import { z } from 'zod';
import {
  getCuratedSaasProgramBySlug,
  type CuratedSaasNiche,
} from '../offers/curated-saas-directory';
import {
  resolveGeoComparisonPage,
  resolveGeoReviewPage,
} from '../geo-landing/geo-affiliate-compiler';
import {
  computeDeterministicComparisonRoi,
  computeReviewPageRoi,
  type RoiLeadTier,
  type RoiUsageMode,
} from '../geo-landing/geo-roi-calculator';
import type { GeoLocale } from '../geo-landing/geo-affiliate-types';

export const DEFAULT_OPERATOR_TENANT_SCOPE_ID = '__operator_b2b_editorial__';

const FREE_CONSUMER_EMAIL_DOMAINS: ReadonlySet<string> = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'ymail.com', 'hotmail.com',
  'outlook.com', 'live.com', 'msn.com', 'icloud.com', 'me.com', 'mac.com',
  'proton.me', 'protonmail.com', 'aol.com', 'zoho.com', 'gmx.com',
]);

const DISPOSABLE_EMAIL_DOMAINS: ReadonlySet<string> = new Set([
  'mailinator.com', 'guerrillamail.com', 'tempmail.com', 'temp-mail.org',
  '10minutemail.com', 'yopmail.com', 'trashmail.com', 'sharklasers.com',
  'getnada.com', 'dispostable.com', 'fakeinbox.com', 'maildrop.cc',
]);

const EMAIL_SCHEMA = z.string().trim().toLowerCase().email().max(254);

export type EmailClassificationResult =
  | {
      readonly ok: true;
      readonly normalizedEmail: string;
      readonly emailDomain: string;
      readonly isWorkEmail: boolean;
      readonly scoreBonus: 0 | 10;
    }
  | {
      readonly ok: false;
      readonly code: 'INVALID_EMAIL' | 'DISPOSABLE_EMAIL';
      readonly message: string;
    };

export function classifyB2bLeadEmail(rawEmail: string): EmailClassificationResult {
  const parsed = EMAIL_SCHEMA.safeParse(rawEmail);
  if (!parsed.success) {
    return { ok: false, code: 'INVALID_EMAIL', message: 'Please provide a valid email address.' };
  }

  const normalizedEmail = parsed.data;
  const atIdx = normalizedEmail.lastIndexOf('@');
  const emailDomain = atIdx >= 0 ? normalizedEmail.slice(atIdx + 1) : '';
  if (!emailDomain || !emailDomain.includes('.')) {
    return { ok: false, code: 'INVALID_EMAIL', message: 'Email domain is invalid.' };
  }

  if (DISPOSABLE_EMAIL_DOMAINS.has(emailDomain)) {
    return {
      ok: false,
      code: 'DISPOSABLE_EMAIL',
      message: 'Disposable email domains are not supported for TCO reports or price-drift alerts.',
    };
  }

  const isWorkEmail = !FREE_CONSUMER_EMAIL_DOMAINS.has(emailDomain);
  return {
    ok: true,
    normalizedEmail,
    emailDomain,
    isWorkEmail,
    scoreBonus: isWorkEmail ? 10 : 0,
  };
}

export function deriveLeadTierFromScore(score: number): RoiLeadTier {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 65) return 'tier_a_whale';
  if (clamped >= 35) return 'tier_b_pro';
  return 'tier_c_hobby';
}

export function applyWorkEmailLeadScoreBonus(
  baseLeadScore: number,
  isWorkEmail: boolean,
): { readonly leadScore: number; readonly leadTier: RoiLeadTier } {
  const leadScore = Math.max(0, Math.min(100, Math.round(baseLeadScore) + (isWorkEmail ? 10 : 0)));
  return { leadScore, leadTier: deriveLeadTierFromScore(leadScore) };
}

export interface EditorialSurfaceBranding {
  readonly mode: 'neutral_editorial' | 'sophia_default';
  readonly brandName: string;
  readonly taglineVi: string;
  readonly taglineEn: string;
  readonly tenantScopeId: string;
}

const DEFAULT_PLATFORM_HOSTS: ReadonlySet<string> = new Set([
  'aff.mekongmind.com',
  'sophia-ai-factory.minhlong-rice.workers.dev',
  'localhost',
  '127.0.0.1',
]);

function parseAllowedEditorialHosts(editorialHostOverride?: string): ReadonlySet<string> {
  const rawList = [
    editorialHostOverride ?? '',
    process.env.B2B_EDITORIAL_HOST ?? '',
    process.env.B2B_EDITORIAL_ALLOWED_HOSTS ?? '',
  ]
    .join(',')
    .split(',')
    .map((h) => h.trim().toLowerCase().split(':')[0] ?? '')
    .filter((h) => h.length > 0 && !DEFAULT_PLATFORM_HOSTS.has(h));
  return new Set(rawList);
}

export function resolveEditorialSurfaceBranding(
  hostHeader?: string | null,
  envOverrides?: { readonly brandName?: string; readonly editorialHost?: string },
): EditorialSurfaceBranding {
  const normalizedHost = (hostHeader ?? '').trim().toLowerCase().split(':')[0] ?? '';
  const allowedEditorialHosts = parseAllowedEditorialHosts(envOverrides?.editorialHost);
  const configuredBrand = (envOverrides?.brandName ?? process.env.B2B_EDITORIAL_BRAND_NAME ?? '').trim();

  if (normalizedHost.length > 0 && allowedEditorialHosts.has(normalizedHost)) {
    return {
      mode: 'neutral_editorial',
      brandName: configuredBrand || 'StackProof B2B Benchmarks',
      taglineVi: 'Báo Cáo TCO & Kiểm Định Giá Phần Mềm B2B Độc Lập',
      taglineEn: 'Independent B2B Software TCO & Pricing Benchmarks',
      tenantScopeId: normalizedHost,
    };
  }

  return {
    mode: 'sophia_default',
    brandName: 'Sophia AI Factory',
    taglineVi: 'Kiểm Định TCO SaaS & Hệ Sinh Thái Video AI BYOK',
    taglineEn: 'Verified SaaS TCO Benchmarks & BYOK AI Video Stack',
    tenantScopeId: DEFAULT_OPERATOR_TENANT_SCOPE_ID,
  };
}

export function resolveCanonicalVaultOrigin(
  hostHeader?: string | null,
  envOverrides?: { readonly editorialHost?: string },
): string {
  const normalizedHost = (hostHeader ?? '').trim().toLowerCase().split(':')[0] ?? '';
  const allowedEditorialHosts = parseAllowedEditorialHosts(envOverrides?.editorialHost);
  if (normalizedHost && allowedEditorialHosts.has(normalizedHost)) {
    return `https://${normalizedHost}`;
  }
  if (
    normalizedHost === 'aff.mekongmind.com' ||
    normalizedHost === 'sophia-ai-factory.minhlong-rice.workers.dev'
  ) {
    return `https://${normalizedHost}`;
  }
  return 'https://aff.mekongmind.com';
}

export interface ServerSideScenarioRoiInput {
  readonly slug: string;
  readonly mode: 'review' | 'compare';
  readonly locale: GeoLocale;
  readonly monthlyUnits: number;
  readonly teamSeats: number;
  readonly hourlyLaborRateCents: number;
  readonly usageMode: RoiUsageMode;
}

export interface ServerSideScenarioRoiResult {
  readonly slug: string;
  readonly brandName: string;
  readonly primaryNiche: CuratedSaasNiche;
  readonly monthlyUnits: number;
  readonly teamSeats: number;
  readonly hourlyLaborRateCents: number;
  readonly usageMode: RoiUsageMode;
  readonly estimatedSpendCents: number;
  readonly estimatedSavingsCents: number;
  readonly breakEvenDays: number | null;
  readonly leadScore: number;
  readonly leadTier: RoiLeadTier;
}

export function computeServerSideScenarioRoi(
  input: ServerSideScenarioRoiInput,
): ServerSideScenarioRoiResult {
  const overrides = {
    monthlyUnits: input.monthlyUnits,
    teamSeats: input.teamSeats,
    hourlyLaborRateCents: input.hourlyLaborRateCents,
    usageMode: input.usageMode,
  };

  if (input.mode === 'compare') {
    const model = resolveGeoComparisonPage(input.slug, { locale: input.locale });
    const pair = computeDeterministicComparisonRoi(model, overrides);
    const primarySlug = model.left?.slug ?? input.slug.split('-vs-')[0] ?? input.slug;
    const program = getCuratedSaasProgramBySlug(primarySlug);
    const leadScore = Math.max(pair.leftResult.leadScore, pair.rightResult.leadScore);
    return {
      slug: model.slug,
      brandName: model.heading,
      primaryNiche: program?.niche ?? 'ai_video',
      monthlyUnits: pair.leftResult.inputs.monthlyUnits,
      teamSeats: pair.leftResult.inputs.teamSeats,
      hourlyLaborRateCents: pair.leftResult.inputs.hourlyLaborRateCents,
      usageMode: pair.leftResult.inputs.usageMode,
      estimatedSpendCents: pair.leftResult.estimatedSaasSpendMonthlyCents,
      estimatedSavingsCents: pair.leftResult.estimatedNetMonthlySavingsCents,
      breakEvenDays: pair.leftResult.breakEvenDays,
      leadScore,
      leadTier: deriveLeadTierFromScore(leadScore),
    };
  }

  const model = resolveGeoReviewPage(input.slug, { locale: input.locale });
  const roi = computeReviewPageRoi(model, overrides);
  const program = getCuratedSaasProgramBySlug(model.slug);
  return {
    slug: model.slug,
    brandName: model.brandName,
    primaryNiche: program?.niche ?? 'ai_video',
    monthlyUnits: roi.inputs.monthlyUnits,
    teamSeats: roi.inputs.teamSeats,
    hourlyLaborRateCents: roi.inputs.hourlyLaborRateCents,
    usageMode: roi.inputs.usageMode,
    estimatedSpendCents: roi.estimatedSaasSpendMonthlyCents,
    estimatedSavingsCents: roi.estimatedNetMonthlySavingsCents,
    breakEvenDays: roi.breakEvenDays,
    leadScore: roi.leadScore,
    leadTier: roi.leadTier,
  };
}
