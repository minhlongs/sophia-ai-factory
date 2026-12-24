/**
 * Pre-publish re-verification for the OPC execution publish worker.
 *
 * Re-reads the durable run, verified media artifact, campaign approval,
 * kill-switch state, and active YouTube publishing channel immediately before
 * enqueueing or executing the YouTube upload (with configured privacyStatus).
 *
 * Layer: tree/affiliate/execution
 * @module tree/affiliate/execution/publish-verify
 */

import { computeApprovalPayloadHash, type CampaignApprovalPayload } from '@/seed/security/approval-payload-hash';
import { getCampaignApprovalById } from '@/tree/affiliate/approval/campaign-approval-repo';
import { getAffiliateKillSwitchState } from '@/tree/affiliate/kill-switch/kill-switch-store';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import {
  parseSocialRelayConfig,
  SOCIAL_RELAY_PROVIDER_KEY,
} from '@/tree/publishing/social-relay-adapter';
import { routeChannelStrategy } from '@/tree/strategy/hu-thuc-channel-router';
import { loadPersonaProfileById } from '@/tree/video/persona/persona-reader';
import { evaluatePublishGate, type ExecutionBlockReason, type VerifiedArtifact } from './execution-contract';
import type { ExecutionRunRecord } from './execution-repo';

export type PublishPrivacyStatus = 'public' | 'unlisted' | 'private';

export const BYOK_SOCIAL_RELAY_CHANNEL_ID = 'byok_social_relay' as const;

export interface PublishReadyContext {
  ok: true;
  userId: string;
  channelId: string;
  artifactId: string;
  title: string;
  caption: string;
  productLink: string;
  privacyStatus: PublishPrivacyStatus;
  deliveryMode?: 'youtube_oauth' | 'social_relay';
}

export type PublishVerifyResult =
  | PublishReadyContext
  | {
      ok: false;
      reason: ExecutionBlockReason | 'RUN_NOT_RENDERED' | 'APPROVAL_MISSING';
      message: string;
      /** True when no publish channel/relay is configured and no targetAccount was pinned. */
      noChannelConfigured?: boolean;
    };

interface ArtifactRow {
  id: string;
  storage_key: string;
  media_type: string;
  byte_size: number;
  duration_sec: number | null;
  checksum_sha256: string;
  is_fixture: number;
  verified_at: number;
}

interface ChannelRow {
  id: string;
  external_account_id: string | null;
  access_token: string | null;
}

function parseApprovalPayload(raw: string | null | undefined): CampaignApprovalPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CampaignApprovalPayload>;
    if (
      typeof parsed.scriptBody !== 'string' ||
      typeof parsed.affiliateTargetUrl !== 'string' ||
      typeof parsed.jurisdiction !== 'string' ||
      typeof parsed.disclosureText !== 'string' ||
      typeof parsed.maxRenderCostCents !== 'number'
    ) {
      return null;
    }
    return parsed as CampaignApprovalPayload;
  } catch {
    return null;
  }
}

function parsePrivacyStatus(raw: unknown): PublishPrivacyStatus {
  if (raw === 'public' || raw === 'unlisted' || raw === 'private') {
    return raw;
  }
  return 'public';
}

interface ParsedDispatch {
  userId: string;
  productName?: string;
  alternativeName?: string;
  personaId?: string;
  estimatedCommissionUsd?: number;
  payback90dCommissionUsd?: number;
  privacyStatus: PublishPrivacyStatus;
}

function parseDispatch(raw: string | null | undefined): ParsedDispatch | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      userId?: unknown;
      productName?: unknown;
      alternativeName?: unknown;
      personaId?: unknown;
      estimatedCommissionUsd?: unknown;
      payback90dCommissionUsd?: unknown;
      privacyStatus?: unknown;
    };
    if (typeof parsed.userId !== 'string' || !parsed.userId) return null;
    return {
      userId: parsed.userId,
      productName: typeof parsed.productName === 'string' ? parsed.productName : undefined,
      alternativeName: typeof parsed.alternativeName === 'string' ? parsed.alternativeName : undefined,
      personaId: typeof parsed.personaId === 'string' && parsed.personaId.trim() ? parsed.personaId.trim() : undefined,
      estimatedCommissionUsd:
        typeof parsed.estimatedCommissionUsd === 'number' && Number.isFinite(parsed.estimatedCommissionUsd)
          ? parsed.estimatedCommissionUsd
          : undefined,
      payback90dCommissionUsd:
        typeof parsed.payback90dCommissionUsd === 'number' && Number.isFinite(parsed.payback90dCommissionUsd)
          ? parsed.payback90dCommissionUsd
          : undefined,
      privacyStatus: parsePrivacyStatus(parsed.privacyStatus),
    };
  } catch {
    return null;
  }
}

function resolveAppOrigin(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    process.env.BETTER_AUTH_URL ||
    process.env.WORKER_TECHNICAL_URL ||
    'https://aff.mekongmind.com';
  return raw.replace(/\/+$/, '');
}

function buildSeoPublishTitle(dispatch: ParsedDispatch, fallbackCampaignId: string): string {
  const productName = dispatch.productName?.trim();
  if (!productName) return fallbackCampaignId;
  const alternativeName = dispatch.alternativeName?.trim() || undefined;
  const { searchIntentTitleTemplates } = routeChannelStrategy({
    targetStrategy: 'SEARCH_HIGH_INTENT',
    commissionUsd: dispatch.estimatedCommissionUsd ?? 0,
    payback90dCommissionUsd: dispatch.payback90dCommissionUsd,
    productName,
    alternativeName,
  });
  if (alternativeName && searchIntentTitleTemplates[0] && !searchIntentTitleTemplates[0].includes('[Alt]')) {
    return searchIntentTitleTemplates[0];
  }
  const safeTemplate = searchIntentTitleTemplates.find(
    (tpl) => !tpl.includes('[Alt]') && !tpl.includes('[Product]'),
  );
  return safeTemplate ?? `${productName} — Review`;
}

function buildPublishCaption(parts: {
  scriptBody: string;
  affiliateTargetUrl?: string;
  kolHubUrl?: string;
  disclosureText: string;
}): string {
  const sections: string[] = [];
  const script = parts.scriptBody.trim();
  if (script) sections.push(script);
  const links: string[] = [];
  const affiliateLink = parts.affiliateTargetUrl?.trim();
  if (affiliateLink) links.push(`Try it here: ${affiliateLink}`);
  if (parts.kolHubUrl) links.push(`Full Toolkit & Reviews: ${parts.kolHubUrl}`);
  if (links.length > 0) sections.push(links.join('\n'));
  const disclosure = parts.disclosureText.trim();
  if (disclosure) sections.push(disclosure);
  return sections.join('\n\n').trim();
}

async function resolveKolHubUrl(
  db: D1Database,
  tenantId: string,
  personaId: string | undefined,
  campaignId: string,
): Promise<string | undefined> {
  if (!personaId) return undefined;
  try {
    const persona = await loadPersonaProfileById(db, tenantId, personaId);
    const slug = persona?.slug?.trim();
    return slug ? `${resolveAppOrigin()}/c/${slug}?src=${encodeURIComponent(campaignId)}` : undefined;
  } catch {
    return undefined;
  }
}

async function hasConfiguredByokSocialRelay(userId: string, tenantId: string): Promise<boolean> {
  try {
    const relayLookup = await lookupUserApiKey(userId, SOCIAL_RELAY_PROVIDER_KEY, tenantId);
    return relayLookup.status === 'FOUND' && parseSocialRelayConfig(relayLookup.key) !== null;
  } catch {
    return false;
  }
}

async function readKillSwitchFailClosed(tenantId: string): Promise<{ active: boolean; known: boolean }> {
  try {
    return await getAffiliateKillSwitchState(tenantId);
  } catch {
    return { active: true, known: false };
  }
}

async function resolveYoutubeChannel(db: D1Database, tenantId: string, targetAccount?: string): Promise<ChannelRow | null> {
  const rows = await db
    .prepare(
      `SELECT id, external_account_id, access_token FROM publishing_channels
       WHERE tenant_id = ? AND provider = 'youtube' AND status = 'active' ORDER BY created_at DESC`,
    )
    .bind(tenantId)
    .all<ChannelRow>();
  const list = rows.results ?? [];
  if (targetAccount) {
    return list.find((ch) => ch.id === targetAccount || ch.external_account_id === targetAccount) ?? null;
  }
  return list[0] ?? null;
}

function buildBlockedPublishResult(params: {
  reason: ExecutionBlockReason | 'RUN_NOT_RENDERED' | 'APPROVAL_MISSING';
  targetAccount?: string;
  hasChannel: boolean;
  hasByokSocialRelay: boolean;
}): PublishVerifyResult {
  const noChannelConfigured =
    params.reason === 'CREDENTIALS_MISSING' &&
    !params.targetAccount?.trim() &&
    !params.hasChannel &&
    !params.hasByokSocialRelay;
  return {
    ok: false,
    reason: params.reason,
    message: `Publish gate blocked: ${params.reason}`,
    ...(noChannelConfigured ? { noChannelConfigured: true } : {}),
  };
}

export async function verifyPublishReady(deps: {
  db: D1Database;
  tenantId: string;
  run: ExecutionRunRecord;
  nowMs?: number;
}): Promise<PublishVerifyResult> {
  const { db, tenantId, run } = deps;
  const now = deps.nowMs ?? Date.now();
  if (run.tenantId !== tenantId) {
    return { ok: false, reason: 'TENANT_REQUIRED', message: 'Run does not belong to this workspace' };
  }
  if (run.state !== 'rendered' && run.state !== 'publish_queued') {
    return { ok: false, reason: 'RUN_NOT_RENDERED', message: `Run is ${run.state}, not rendered` };
  }
  if (!run.approvalId) {
    return { ok: false, reason: 'APPROVAL_MISSING', message: 'Run has no bound approval' };
  }
  const approval = await getCampaignApprovalById(db, tenantId, run.approvalId);
  if (!approval) {
    return { ok: false, reason: 'APPROVAL_MISSING', message: `Approval ${run.approvalId} missing` };
  }
  const payload = parseApprovalPayload(approval.payloadJson);
  const dispatch = parseDispatch(approval.dispatchJson);
  if (!payload || !dispatch) {
    return { ok: false, reason: 'APPROVAL_INVALIDATED', message: 'Approval payload or dispatch corrupt' };
  }
  const currentHash = await computeApprovalPayloadHash(payload);
  const artRow = await db
    .prepare(
      `SELECT id, storage_key, media_type, byte_size, duration_sec, checksum_sha256, is_fixture, verified_at
       FROM affiliate_media_artifacts WHERE tenant_id = ? AND run_id = ? LIMIT 1`,
    )
    .bind(tenantId, run.id)
    .first<ArtifactRow>();
  const artifact: VerifiedArtifact | null = artRow
    ? {
        id: artRow.id, storageKey: artRow.storage_key, mediaType: 'video/mp4', byteSize: artRow.byte_size,
        checksumSha256: artRow.checksum_sha256, isFixture: artRow.is_fixture === 1,
        verifiedAtMs: artRow.verified_at, durationSec: artRow.duration_sec ?? undefined,
      }
    : null;
  const channel = await resolveYoutubeChannel(db, tenantId, payload.targetAccount);
  const hasByokSocialRelay = channel ? false : await hasConfiguredByokSocialRelay(dispatch.userId, tenantId);
  const effectiveChannelId = channel?.id ?? (hasByokSocialRelay ? BYOK_SOCIAL_RELAY_CHANNEL_ID : undefined);
  const killState = await readKillSwitchFailClosed(tenantId);
  const gate = evaluatePublishGate({
    tenantId, state: run.state === 'publish_queued' ? 'rendered' : run.state,
    jurisdictionKnown: Boolean(payload.jurisdiction && payload.jurisdiction !== 'UNKNOWN'),
    termsVerified: Boolean(run.offerId),
    approval: {
      status: approval.status, currentHash, storedHash: approval.approvalPayloadHash,
      approvedAtMs: approval.approvedAtMs, expiresAtMs: approval.expiresAtMs,
      revokedAtMs: approval.revokedAtMs, nowMs: now,
    },
    killSwitchActive: killState.active || !killState.known,
    reservedCostCents: run.reservedCostCents,
    maxCostCents: Math.max(0, Math.round(payload.maxRenderCostCents)),
    credentialsConnected: Boolean(channel?.access_token) || hasByokSocialRelay,
    artifact, affiliateTargetUrl: payload.affiliateTargetUrl,
    targetAccount: effectiveChannelId, outcomeKnown: true,
  });
  if (!gate.ok || !effectiveChannelId || !artifact) {
    return buildBlockedPublishResult({
      reason: !gate.ok ? gate.error : 'CREDENTIALS_MISSING',
      targetAccount: payload.targetAccount,
      hasChannel: Boolean(channel),
      hasByokSocialRelay,
    });
  }
  const kolHubUrl = await resolveKolHubUrl(db, tenantId, dispatch.personaId, run.campaignId);
  return {
    ok: true,
    userId: dispatch.userId,
    channelId: effectiveChannelId,
    artifactId: artifact.id,
    title: buildSeoPublishTitle(dispatch, run.campaignId),
    caption: buildPublishCaption({
      scriptBody: payload.scriptBody,
      affiliateTargetUrl: payload.affiliateTargetUrl,
      kolHubUrl,
      disclosureText: payload.disclosureText,
    }),
    productLink: payload.affiliateTargetUrl,
    privacyStatus: dispatch.privacyStatus,
    deliveryMode: channel ? 'youtube_oauth' : 'social_relay',
  };
}
