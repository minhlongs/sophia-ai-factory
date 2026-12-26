/**
 * Zero-COGS Pure-Data MCP <-> Sophia Web UI Video Auto-Sync
 *
 * Bridges ZAi CLI / MCP video outputs into Sophia Web UI D1 tables (~3 KB JSON metadata,
 * 0 bytes MP4 stored on Sophia R2) using customer BYOS S3/R2 SigV4 presigned PUT or
 * customer BYOK `fal.storage` CDN.
 *
 * Layer: tree (imports `@/seed/*` and sibling `@/tree/*` ONLY)
 * @module tree/mcp-video-agent/marketing-execution/mcp-web-ui-video-sync
 */

import { SOPHIA_BASE_URL } from '@/seed/aeo/ground-truth-catalog';
import { getUserWorkspaceIds } from '@/seed/auth/workspace-access';
import { computeApprovalPayloadHash } from '@/seed/security/approval-payload-hash';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import {
  buildAwsV4PutRequest,
  parseByokS3StorageConfig,
  type ByokS3StorageConfig,
} from '@/seed/storage/byok-s3-presign';
import { DEFAULT_STORAGE } from '@/seed/tenant-settings/defaults';
import { getOrDefault } from '@/seed/tenant-settings/registry';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { isAllowedFalMediaUrl } from '@/tree/video/realism/fal-queue-ssrf-client';
import type { SynthesizeByokFalMediaInput } from './marketing-execution-schemas';
import type { ViralPackJobDescriptor } from './byok-fal-viral-pack-queue';

export const FAL_STORAGE_INITIATE_URL =
  'https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3';
const SYNC_HTTP_TIMEOUT_MS = 12_000;
const PRELIMINARY_SHA256 = '0'.repeat(64);
const PRIMARY_VIDEO_JOB_PRIORITY = ['kol_hook', 'kol_trust', 'kol_cta', 'broll_1', 'broll_2'] as const;

export interface McpMediaSyncUploadInitiated {
  readonly backend: 'customer_s3' | 'customer_fal_cdn';
  readonly uploadUrl: string;
  readonly fileUrl: string;
  readonly uploadMethod: 'PUT';
  readonly uploadHeaders: Readonly<Record<string, string>>;
}

export interface McpMediaSyncCommitted {
  readonly synced: true;
  readonly tenantId: string;
  readonly videoId: string;
  readonly runId: string;
  readonly campaignId: string;
  readonly approvalId: string;
  readonly syncedVideoUrl: string;
  readonly metadataOnly?: boolean;
  readonly stagingCode?: 'FAL_STORAGE_QUOTA_EXHAUSTED_STAGED_METADATA' | 'LOCAL_PACK_METADATA_STAGED';
  readonly bilingualR2Hint?: {
    readonly vi: string;
    readonly en: string;
  };
  readonly webUrls: {
    readonly videoStudio: string;
    readonly campaigns: string;
    readonly approvals: string;
  };
}

export type McpMediaSyncResult = McpMediaSyncUploadInitiated | McpMediaSyncCommitted;

export interface McpMediaSyncResponse {
  readonly status:
    | 'MEDIA_SYNC_UPLOAD_INITIATED'
    | 'MEDIA_SYNC_COMMITTED'
    | 'MEDIA_SYNC_METADATA_STAGED'
    | 'NOT_CONFIGURED'
    | 'UPSTREAM_ERROR';
  readonly maskedKey: string | null;
  readonly mediaSync?: McpMediaSyncResult;
  readonly message?: string;
}

function sanitizeIdSegment(raw: string, fallback = 'run'): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').replace(/^_+|_+$/g, '').slice(0, 64);
  return cleaned || fallback;
}

async function computeTenantScopePrefix(primaryWorkspaceId: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(primaryWorkspaceId.trim()),
  );
  return Array.from(new Uint8Array(digest).slice(0, 6))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function isCampaignOwnedByAnotherWorkspace(
  db: D1Database,
  campaignId: string,
  primaryWorkspaceId: string,
): Promise<boolean> {
  try {
    const existing = await db
      .prepare('SELECT org_id FROM campaigns WHERE id = ? LIMIT 1')
      .bind(campaignId)
      .first<{ org_id?: string | null }>();
    return Boolean(existing?.org_id && existing.org_id !== primaryWorkspaceId);
  } catch {
    return false;
  }
}

function sanitizeFilename(raw: string | undefined): string {
  const base = (raw ?? 'master.mp4').trim().split(/[\\/]/).pop() ?? 'master.mp4';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '').slice(0, 100);
  return cleaned || 'master.mp4';
}

function isAcceptableVideoContentType(raw: string | null): boolean {
  if (!raw) return false;
  const ct = raw.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!ct || ct.startsWith('text/') || ct.includes('html') || ct.includes('json')) {
    return false;
  }
  return ct.startsWith('video/') || ct === 'application/octet-stream' || ct === 'binary/octet-stream';
}

async function resolvePrimaryWorkspaceId(
  ownerId: string,
  db: D1Database | null | undefined,
): Promise<string> {
  if (!db) return ownerId;
  const ids = await getUserWorkspaceIds(ownerId, db).catch(() => []);
  return ids[0] ?? ownerId;
}

async function resolveCustomerS3Config(
  ownerId: string,
  primaryWorkspaceId: string,
  db: D1Database | null | undefined,
  lookupKey: typeof lookupUserApiKey,
): Promise<ByokS3StorageConfig | null> {
  try {
    const lookup = await lookupKey(ownerId, 's3_storage', primaryWorkspaceId);
    if (lookup.status === 'FOUND') {
      const parsed = parseByokS3StorageConfig(lookup.key);
      if (parsed) return parsed;
    }
  } catch {
    // Fall through to tenant storage settings lookup
  }

  if (!db) return null;
  try {
    const storage = await getOrDefault(db, ownerId, 'storage', DEFAULT_STORAGE);
    if (!storage.useTenantStorage) return null;
    const { r2Endpoint, r2BucketName, r2AccessKeyId, r2SecretAccessKey, r2PublicBaseUrl } = storage;
    if (!r2Endpoint || !r2BucketName || !r2AccessKeyId || !r2SecretAccessKey || !r2PublicBaseUrl) {
      return null;
    }
    return parseByokS3StorageConfig(
      JSON.stringify({
        endpoint: r2Endpoint,
        region: 'auto',
        bucket: r2BucketName,
        accessKeyId: r2AccessKeyId,
        secretAccessKey: r2SecretAccessKey,
        publicBaseUrl: r2PublicBaseUrl,
      }),
    );
  } catch {
    return null;
  }
}

async function verifyReachableVideoUrl(
  url: string,
  fetchImpl: typeof fetch,
): Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }> {
  const probe = async (method: 'HEAD' | 'GET'): Promise<Response> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SYNC_HTTP_TIMEOUT_MS);
    try {
      return await fetchImpl(url, {
        method,
        headers: method === 'GET' ? { Range: 'bytes=0-1023' } : undefined,
        redirect: 'manual',
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let res = await probe('HEAD');
    if (res.status === 405 || res.status === 501 || res.status === 403) {
      await res.body?.cancel().catch(() => undefined);
      res = await probe('GET');
    }
    await res.body?.cancel().catch(() => undefined);
    if (res.status !== 200 && res.status !== 206) {
      return { ok: false, message: `Video URL probe returned HTTP ${res.status}.` };
    }
    const contentType = res.headers.get('content-type');
    if (!isAcceptableVideoContentType(contentType)) {
      return {
        ok: false,
        message: `Video URL returned unsupported content-type "${contentType ?? 'missing'}".`,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: `Video URL probe failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

interface PersistD1SyncParams {
  readonly db: D1Database;
  readonly ownerId: string;
  readonly primaryWorkspaceId: string;
  readonly cleanRunId: string;
  readonly campaignId: string;
  readonly title: string;
  readonly niche: string;
  readonly market: string;
  readonly locale: string;
  readonly fileUrl: string;
  readonly byteSize: number;
  readonly durationSec: number;
  readonly sha256: string;
  readonly affiliateTargetUrl: string;
  readonly scriptSummary: string;
  readonly kolModel: string;
  readonly estimatedCostCents: number;
  readonly cleanupPreliminaryArtifacts: boolean;
}

async function upsertLegacyCampaignAndVideoRows(params: {
  readonly db: D1Database;
  readonly ownerId: string;
  readonly primaryWorkspaceId: string;
  readonly cleanRunId: string;
  readonly resolvedCampaignId: string;
  readonly videoId: string;
  readonly title: string;
  readonly niche: string;
  readonly scriptSummary: string;
  readonly fileUrl: string;
  readonly roundedDuration: number;
}): Promise<void> {
  const {
    db,
    ownerId,
    primaryWorkspaceId,
    cleanRunId,
    resolvedCampaignId,
    videoId,
    title,
    niche,
    scriptSummary,
    fileUrl,
    roundedDuration,
  } = params;

  try {
    await db
      .prepare(
        `INSERT INTO campaigns (
          id, user_id, org_id, title, topic, status, progress, script_content, video_url
        ) VALUES (?, ?, ?, ?, ?, 'completed', 100, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          topic = excluded.topic,
          status = 'completed',
          progress = 100,
          script_content = excluded.script_content,
          video_url = excluded.video_url,
          updated_at = datetime('now')
        WHERE campaigns.org_id = excluded.org_id`,
      )
      .bind(
        resolvedCampaignId,
        ownerId,
        primaryWorkspaceId,
        title,
        niche || 'SaaS Global',
        scriptSummary || title,
        fileUrl,
      )
      .run();
  } catch {
    // Partial test schemas may omit legacy campaigns table
  }

  try {
    await db
      .prepare(
        `INSERT INTO videos (
          id, user_id, heygen_job_id, title, status, video_url, duration_sec
        ) VALUES (?, ?, ?, ?, 'completed', ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          status = 'completed',
          video_url = excluded.video_url,
          duration_sec = excluded.duration_sec,
          updated_at = datetime('now')
        WHERE videos.user_id = excluded.user_id`,
      )
      .bind(videoId, ownerId, `zai_cli:${cleanRunId}`, title, fileUrl, roundedDuration)
      .run();
  } catch {
    // Partial test schemas may omit legacy videos table
  }
}

function scrubUpstreamErrorSnippet(raw: string, falKey: string): string {
  let cleaned = raw.replace(/\s+/g, ' ').trim();
  if (falKey) {
    cleaned = cleaned.split(falKey).join('[redacted]');
  }
  cleaned = cleaned.replace(/(?:Bearer|Key)\s+[A-Za-z0-9._:/-]+/gi, '[redacted]');
  return cleaned.slice(0, 160);
}

async function readSafeUpstreamErrorDetail(res: Response, falKey: string): Promise<string> {
  try {
    const rawText = (await res.text()).slice(0, 1024);
    if (!rawText.trim()) return '';
    try {
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const detail =
        typeof parsed.detail === 'string'
          ? parsed.detail
          : typeof parsed.message === 'string'
            ? parsed.message
            : typeof parsed.error === 'string'
              ? parsed.error
              : rawText;
      return scrubUpstreamErrorSnippet(detail, falKey);
    } catch {
      return scrubUpstreamErrorSnippet(rawText, falKey);
    }
  } catch {
    return '';
  }
}

async function initiateFalStorageUpload(params: {
  readonly falKey: string;
  readonly maskedKey: string | null;
  readonly cleanFilename: string;
  readonly contentType: string;
  readonly fetchImpl: typeof fetch;
}): Promise<McpMediaSyncResponse> {
  const { falKey, maskedKey, cleanFilename, contentType, fetchImpl } = params;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SYNC_HTTP_TIMEOUT_MS);
  try {
    const res = await fetchImpl(FAL_STORAGE_INITIATE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Key ${falKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ file_name: cleanFilename, content_type: contentType }),
      redirect: 'manual',
      signal: controller.signal,
    });
    if (res.status < 200 || res.status >= 300) {
      const detail = await readSafeUpstreamErrorDetail(res, falKey);
      return {
        status: 'UPSTREAM_ERROR',
        maskedKey,
        message: `fal.storage initiate returned HTTP ${res.status}${detail ? `: ${detail}` : ''}.`,
      };
    }
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const rawUploadUrl = typeof json?.upload_url === 'string' ? json.upload_url.trim() : '';
    const rawFileUrl = typeof json?.file_url === 'string' ? json.file_url.trim() : '';
    if (!rawUploadUrl || !rawFileUrl) {
      return {
        status: 'UPSTREAM_ERROR',
        maskedKey,
        message: 'fal.storage initiate response missing upload_url or file_url.',
      };
    }
    const safeUploadUrl = assertSafePublicHttpsUrl(rawUploadUrl).toString();
    const safeFileUrl = assertSafePublicHttpsUrl(rawFileUrl).toString();
    if (!isAllowedFalMediaUrl(safeFileUrl)) {
      return {
        status: 'UPSTREAM_ERROR',
        maskedKey,
        message: 'fal.storage returned disallowed file_url host.',
      };
    }
    return {
      status: 'MEDIA_SYNC_UPLOAD_INITIATED',
      maskedKey,
      mediaSync: {
        backend: 'customer_fal_cdn',
        uploadUrl: safeUploadUrl,
        fileUrl: safeFileUrl,
        uploadMethod: 'PUT',
        uploadHeaders: { 'Content-Type': contentType },
      },
    };
  } catch (err) {
    const safeErr = scrubUpstreamErrorSnippet(err instanceof Error ? err.message : String(err), falKey);
    return {
      status: 'UPSTREAM_ERROR',
      maskedKey,
      message: `fal.storage initiate failed: ${safeErr}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function persistSyncedVideoInD1(params: PersistD1SyncParams): Promise<McpMediaSyncCommitted> {
  const {
    db,
    ownerId,
    primaryWorkspaceId,
    cleanRunId,
    campaignId,
    title,
    niche,
    market,
    locale,
    fileUrl,
    byteSize,
    durationSec,
    sha256,
    affiliateTargetUrl,
    scriptSummary,
    kolModel,
    estimatedCostCents,
    cleanupPreliminaryArtifacts,
  } = params;

  const nowMs = Date.now();
  const tenantPrefix = await computeTenantScopePrefix(primaryWorkspaceId);
  const scopedRunKey = `${tenantPrefix}_${cleanRunId}`;
  const approvalId = `appr_zai_${scopedRunKey}`;
  const execRunId = `run_zai_${scopedRunKey}`;
  const artifactId = `art_zai_${scopedRunKey}`;
  const videoId = `vid_zai_${scopedRunKey}`;
  const resolvedCampaignId = campaignId || `camp_zai_${scopedRunKey}`;
  const roundedDuration = Math.max(1, Math.round(durationSec));
  const payloadHash = await computeApprovalPayloadHash({
    scriptBody: scriptSummary || title,
    affiliateTargetUrl,
    jurisdiction: market,
    disclosureText: 'ZAi CLI MCP verified affiliate video sync',
    maxRenderCostCents: estimatedCostCents,
  });

  const payloadJson = JSON.stringify({
    title,
    scriptBody: scriptSummary || title,
    affiliateTargetUrl,
    jurisdiction: market,
  });
  const dispatchJson = JSON.stringify({
    originSource: 'zai_cli',
    trackedUrl: affiliateTargetUrl,
    affiliateTargetUrl,
    kolModel,
  });

  await db
    .prepare(
      `INSERT INTO agent_campaign_approvals (
        id, tenant_id, campaign_id, niche, jurisdiction, approval_payload_hash,
        estimated_render_cost_cents, status, approved_by, approved_at, executed_at,
        payload_json, dispatch_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'executed', ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        campaign_id = excluded.campaign_id,
        approval_payload_hash = excluded.approval_payload_hash,
        estimated_render_cost_cents = excluded.estimated_render_cost_cents,
        status = 'executed',
        approved_by = excluded.approved_by,
        approved_at = excluded.approved_at,
        executed_at = excluded.executed_at,
        payload_json = excluded.payload_json,
        dispatch_json = excluded.dispatch_json
      WHERE agent_campaign_approvals.tenant_id = excluded.tenant_id`,
    )
    .bind(
      approvalId,
      primaryWorkspaceId,
      resolvedCampaignId,
      niche,
      market,
      payloadHash,
      estimatedCostCents,
      ownerId,
      nowMs,
      nowMs,
      payloadJson,
      dispatchJson,
      nowMs,
    )
    .run();

  await db
    .prepare(
      `INSERT INTO affiliate_execution_runs (
        id, tenant_id, campaign_id, approval_id, idempotency_key, state,
        locale, market, artifact_id, reserved_cost_cents, actual_cost_cents,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'rendered', ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        campaign_id = excluded.campaign_id,
        approval_id = excluded.approval_id,
        state = 'rendered',
        artifact_id = excluded.artifact_id,
        actual_cost_cents = excluded.actual_cost_cents,
        updated_at = excluded.updated_at
      WHERE affiliate_execution_runs.tenant_id = excluded.tenant_id`,
    )
    .bind(
      execRunId,
      primaryWorkspaceId,
      resolvedCampaignId,
      approvalId,
      `zai_cli:${cleanRunId}`,
      locale,
      market,
      artifactId,
      estimatedCostCents,
      estimatedCostCents,
      nowMs,
      nowMs,
    )
    .run();

  if (cleanupPreliminaryArtifacts) {
    await db
      .prepare(
        `DELETE FROM affiliate_media_artifacts
         WHERE tenant_id = ? AND run_id = ? AND id != ?`,
      )
      .bind(primaryWorkspaceId, execRunId, artifactId)
      .run();
  }

  await db
    .prepare(
      `INSERT INTO affiliate_media_artifacts (
        id, tenant_id, run_id, storage_key, media_type, byte_size,
        duration_sec, checksum_sha256, is_fixture, verified_at, created_at
      ) VALUES (?, ?, ?, ?, 'video/mp4', ?, ?, ?, 0, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        storage_key = excluded.storage_key,
        byte_size = excluded.byte_size,
        duration_sec = excluded.duration_sec,
        checksum_sha256 = excluded.checksum_sha256,
        verified_at = excluded.verified_at
      WHERE affiliate_media_artifacts.tenant_id = excluded.tenant_id`,
    )
    .bind(
      artifactId,
      primaryWorkspaceId,
      execRunId,
      fileUrl,
      byteSize,
      roundedDuration,
      sha256,
      nowMs,
      nowMs,
    )
    .run();

  await upsertLegacyCampaignAndVideoRows({
    db,
    ownerId,
    primaryWorkspaceId,
    cleanRunId,
    resolvedCampaignId,
    videoId,
    title,
    niche,
    scriptSummary,
    fileUrl,
    roundedDuration,
  });

  return {
    synced: true,
    tenantId: primaryWorkspaceId,
    videoId,
    runId: execRunId,
    campaignId: resolvedCampaignId,
    approvalId,
    syncedVideoUrl: fileUrl,
    webUrls: {
      videoStudio: `${SOPHIA_BASE_URL}/vi/video-studio`,
      campaigns: `${SOPHIA_BASE_URL}/vi/dashboard/campaigns`,
      approvals: `${SOPHIA_BASE_URL}/vi/dashboard/approvals`,
    },
  };
}

const BILINGUAL_R2_BYOS_HINT = {
  vi: 'Tài khoản fal.ai đã hết số dư (HTTP 403) và chưa gắn Cloudflare R2 BYOS. Metadata 4-slot, kịch bản và SHA-256 đã được đồng bộ lên Web UI (Chiến dịch / Duyệt & Xuất bản). Gắn R2 BYOS miễn phí trong Setup Wizard để phát trực tiếp MP4 4K.',
  en: 'fal.storage returned HTTP 403 (exhausted balance) and no BYOS S3/R2 bucket is configured yet. Campaign scripts, 4-slot manifest, and SHA-256 hashes were staged to Web UI D1 (Campaigns / Approvals). Attach a free-tier Cloudflare R2 BYOS bucket in Setup Wizard for direct 4K MP4 playback.',
} as const;

export async function stageLocalPackMetadataInD1(params: {
  readonly ownerId: string;
  readonly maskedKey: string | null;
  readonly db?: D1Database | null;
  readonly brandName: string;
  readonly campaignId?: string;
  readonly productUrl?: string;
  readonly locale?: string;
  readonly request: SynthesizeByokFalMediaInput;
  readonly stagingCode: 'FAL_STORAGE_QUOTA_EXHAUSTED_STAGED_METADATA' | 'LOCAL_PACK_METADATA_STAGED';
  readonly upstreamMessage?: string;
}): Promise<McpMediaSyncResponse> {
  const { ownerId, maskedKey, db, brandName, request, stagingCode, upstreamMessage } = params;
  if (!db) {
    return {
      status: 'UPSTREAM_ERROR',
      maskedKey,
      message: 'D1 database context is required for stage_local_pack_metadata.',
    };
  }
  if (!request.syncRunId) {
    return { status: 'UPSTREAM_ERROR', maskedKey, message: 'syncRunId is required.' };
  }
  const cleanRunId = sanitizeIdSegment(request.syncRunId);
  const cleanFilename = sanitizeFilename(request.syncFilename);
  const primaryWorkspaceId = await resolvePrimaryWorkspaceId(ownerId, db);
  const explicitCampaignId = request.syncCampaignId?.trim()
    ? sanitizeIdSegment(request.syncCampaignId)
    : params.campaignId?.trim() || '';
  if (
    explicitCampaignId &&
    (await isCampaignOwnedByAnotherWorkspace(db, explicitCampaignId, primaryWorkspaceId))
  ) {
    return {
      status: 'UPSTREAM_ERROR',
      maskedKey,
      message: 'syncCampaignId belongs to another workspace.',
    };
  }
  const title = request.syncTitle?.trim() || `${brandName} Affiliate Video Pack (Local Staged)`;
  const affiliateTargetUrl = request.syncAffiliateTargetUrl ?? params.productUrl ?? SOPHIA_BASE_URL;
  const slotsSummary = request.syncSlotsManifest?.length
    ? `\n\n[LOCAL_PACK_MANIFEST]\n${JSON.stringify(request.syncSlotsManifest)}`
    : '';
  const committed = await persistSyncedVideoInD1({
    db,
    ownerId,
    primaryWorkspaceId,
    cleanRunId,
    campaignId: explicitCampaignId,
    title,
    niche: 'saas_global',
    market: 'US',
    locale: params.locale ?? 'en',
    fileUrl: `local://zai-pack/${cleanRunId}/${cleanFilename}`,
    byteSize: request.syncByteSize ?? 1,
    durationSec: request.syncDurationSec ?? 1,
    sha256: request.syncSha256 ?? PRELIMINARY_SHA256,
    affiliateTargetUrl,
    scriptSummary: `${request.syncScriptSummary ?? title}${slotsSummary}`,
    kolModel: request.syncKolModel ?? 'meta/muse-video-2/reference-to-video',
    estimatedCostCents: request.syncEstimatedCostCents ?? 0,
    cleanupPreliminaryArtifacts: false,
  });

  return {
    status: 'MEDIA_SYNC_METADATA_STAGED',
    maskedKey,
    message: upstreamMessage
      ? `${stagingCode}: ${upstreamMessage}`
      : `${stagingCode}: Local 4-slot pack metadata staged in Sophia Web UI D1.`,
    mediaSync: {
      ...committed,
      metadataOnly: true,
      stagingCode,
      bilingualR2Hint: BILINGUAL_R2_BYOS_HINT,
    },
  };
}

export async function initiateMcpMediaSyncUpload(params: {
  readonly ownerId: string;
  readonly falKey: string | null;
  readonly maskedKey: string | null;
  readonly db?: D1Database | null;
  readonly brandName?: string;
  readonly campaignId?: string;
  readonly productUrl?: string;
  readonly locale?: string;
  readonly request: SynthesizeByokFalMediaInput;
  readonly lookupKey: typeof lookupUserApiKey;
  readonly fetchImpl: typeof fetch;
}): Promise<McpMediaSyncResponse> {
  const { ownerId, falKey, maskedKey, db, request, lookupKey, fetchImpl } = params;
  if (!request.syncRunId) {
    return { status: 'UPSTREAM_ERROR', maskedKey, message: 'syncRunId is required.' };
  }

  const cleanRunId = sanitizeIdSegment(request.syncRunId);
  const cleanFilename = sanitizeFilename(request.syncFilename);
  const contentType = (request.syncContentType ?? 'video/mp4').trim();
  const primaryWorkspaceId = await resolvePrimaryWorkspaceId(ownerId, db);

  const s3Config = await resolveCustomerS3Config(ownerId, primaryWorkspaceId, db, lookupKey);
  if (s3Config && request.syncSha256) {
    try {
      const objectKey = `tenants/${primaryWorkspaceId}/videos/${cleanRunId}/${cleanFilename}`;
      const signed = await buildAwsV4PutRequest({
        config: s3Config,
        objectKey,
        payloadSha256Hex: request.syncSha256,
        contentType,
      });
      return {
        status: 'MEDIA_SYNC_UPLOAD_INITIATED',
        maskedKey,
        mediaSync: {
          backend: 'customer_s3',
          uploadUrl: signed.url,
          fileUrl: signed.publicUrl,
          uploadMethod: 'PUT',
          uploadHeaders: signed.headers,
        },
      };
    } catch (err) {
      return {
        status: 'UPSTREAM_ERROR',
        maskedKey,
        message: `Customer BYOS S3 presign failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  if (!falKey) {
    if (request.stageMetadataOnFalQuotaExhausted && db) {
      return stageLocalPackMetadataInD1({
        ownerId,
        maskedKey: null,
        db,
        brandName: params.brandName ?? 'ZAi Campaign',
        campaignId: params.campaignId,
        productUrl: params.productUrl,
        locale: params.locale,
        request,
        stagingCode: 'LOCAL_PACK_METADATA_STAGED',
      });
    }
    return {
      status: 'NOT_CONFIGURED',
      maskedKey: null,
      message: 'No active fal-ai or s3_storage BYOK key configured for media sync.',
    };
  }

  const falUpload = await initiateFalStorageUpload({
    falKey,
    maskedKey,
    cleanFilename,
    contentType,
    fetchImpl,
  });

  if (
    falUpload.status === 'UPSTREAM_ERROR' &&
    request.stageMetadataOnFalQuotaExhausted &&
    db &&
    typeof falUpload.message === 'string' &&
    falUpload.message.includes('HTTP 403')
  ) {
    return stageLocalPackMetadataInD1({
      ownerId,
      maskedKey,
      db,
      brandName: params.brandName ?? 'ZAi Campaign',
      campaignId: params.campaignId,
      productUrl: params.productUrl,
      locale: params.locale,
      request,
      stagingCode: 'FAL_STORAGE_QUOTA_EXHAUSTED_STAGED_METADATA',
      upstreamMessage: falUpload.message,
    });
  }

  return falUpload;
}

export async function commitMcpMediaSyncToWebUiD1(params: {
  readonly ownerId: string;
  readonly maskedKey: string | null;
  readonly db?: D1Database | null;
  readonly brandName: string;
  readonly campaignId?: string;
  readonly productUrl?: string;
  readonly locale?: string;
  readonly request: SynthesizeByokFalMediaInput;
  readonly lookupKey: typeof lookupUserApiKey;
  readonly fetchImpl: typeof fetch;
}): Promise<McpMediaSyncResponse> {
  const { ownerId, maskedKey, db, brandName, request, lookupKey, fetchImpl } = params;
  if (!db) {
    return {
      status: 'UPSTREAM_ERROR',
      maskedKey,
      message: 'D1 database context is required for commit_media_sync.',
    };
  }
  if (
    !request.syncRunId ||
    !request.syncFileUrl ||
    !request.syncByteSize ||
    !request.syncDurationSec ||
    !request.syncSha256
  ) {
    return {
      status: 'UPSTREAM_ERROR',
      maskedKey,
      message: 'Missing required sync fields for commit_media_sync.',
    };
  }

  let safeFileUrl: string;
  try {
    safeFileUrl = assertSafePublicHttpsUrl(request.syncFileUrl).toString();
  } catch {
    return {
      status: 'UPSTREAM_ERROR',
      maskedKey,
      message: 'syncFileUrl must be a safe public https:// URL.',
    };
  }

  const primaryWorkspaceId = await resolvePrimaryWorkspaceId(ownerId, db);
  const s3Config = await resolveCustomerS3Config(ownerId, primaryWorkspaceId, db, lookupKey);
  const s3Base = s3Config?.publicBaseUrl.replace(/\/+$/, '');
  const allowedByS3 = Boolean(
    s3Base && (safeFileUrl === s3Base || safeFileUrl.startsWith(`${s3Base}/`)),
  );
  if (!isAllowedFalMediaUrl(safeFileUrl) && !allowedByS3) {
    return {
      status: 'UPSTREAM_ERROR',
      maskedKey,
      message:
        'syncFileUrl host is not allowlisted (must be *.fal.media or the authenticated workspace BYOS S3 publicBaseUrl).',
    };
  }

  const probe = await verifyReachableVideoUrl(safeFileUrl, fetchImpl);
  if (!probe.ok) {
    return { status: 'UPSTREAM_ERROR', maskedKey, message: probe.message };
  }

  const cleanRunId = sanitizeIdSegment(request.syncRunId);
  const explicitCampaignId = request.syncCampaignId?.trim()
    ? sanitizeIdSegment(request.syncCampaignId)
    : params.campaignId?.trim() || '';
  if (
    explicitCampaignId &&
    (await isCampaignOwnedByAnotherWorkspace(db, explicitCampaignId, primaryWorkspaceId))
  ) {
    return {
      status: 'UPSTREAM_ERROR',
      maskedKey,
      message: 'syncCampaignId belongs to another workspace.',
    };
  }
  const title = request.syncTitle?.trim() || `${brandName} Affiliate Video`;
  const affiliateTargetUrl = request.syncAffiliateTargetUrl ?? params.productUrl ?? SOPHIA_BASE_URL;
  const committed = await persistSyncedVideoInD1({
    db,
    ownerId,
    primaryWorkspaceId,
    cleanRunId,
    campaignId: explicitCampaignId,
    title,
    niche: 'saas_global',
    market: 'US',
    locale: params.locale ?? 'en',
    fileUrl: safeFileUrl,
    byteSize: request.syncByteSize,
    durationSec: request.syncDurationSec,
    sha256: request.syncSha256,
    affiliateTargetUrl,
    scriptSummary: request.syncScriptSummary ?? title,
    kolModel: request.syncKolModel ?? 'meta/muse-video-2/reference-to-video',
    estimatedCostCents: request.syncEstimatedCostCents ?? 0,
    cleanupPreliminaryArtifacts: true,
  });

  return {
    status: 'MEDIA_SYNC_COMMITTED',
    maskedKey,
    mediaSync: committed,
  };
}

function extractFirstJobRequestId(jobs: readonly ViralPackJobDescriptor[]): string {
  for (const job of jobs) {
    if (job.requestId?.trim()) return job.requestId.trim();
    const url = job.statusUrl ?? job.responseUrl ?? '';
    const match = /\/requests\/([^/]+)/.exec(url);
    if (match?.[1]) return match[1];
  }
  return `pack_${Date.now()}`;
}

export async function autoStageCompletedViralPackInD1(params: {
  readonly db: D1Database | null | undefined;
  readonly ownerId: string;
  readonly brandName: string;
  readonly campaignId?: string;
  readonly productUrl?: string;
  readonly locale?: string;
  readonly request: SynthesizeByokFalMediaInput;
  readonly jobs: readonly ViralPackJobDescriptor[];
}): Promise<McpMediaSyncCommitted | undefined> {
  if (!params.db) return undefined;
  try {
    let primaryJob: ViralPackJobDescriptor | undefined;
    for (const key of PRIMARY_VIDEO_JOB_PRIORITY) {
      const candidate = params.jobs.find(
        (j) =>
          j.jobKey === key &&
          j.status === 'COMPLETED' &&
          typeof j.mediaUrl === 'string' &&
          isAllowedFalMediaUrl(j.mediaUrl),
      );
      if (candidate) {
        primaryJob = candidate;
        break;
      }
    }
    if (!primaryJob?.mediaUrl) return undefined;

    const rawRunId = params.request.syncRunId ?? `falpack_${extractFirstJobRequestId(params.jobs)}`;
    const cleanRunId = sanitizeIdSegment(rawRunId);
    const primaryWorkspaceId = await resolvePrimaryWorkspaceId(params.ownerId, params.db);
    const explicitCampaignId = params.request.syncCampaignId?.trim()
      ? sanitizeIdSegment(params.request.syncCampaignId)
      : params.campaignId?.trim() || '';
    const safeCampaignId =
      explicitCampaignId &&
      (await isCampaignOwnedByAnotherWorkspace(params.db, explicitCampaignId, primaryWorkspaceId))
        ? ''
        : explicitCampaignId;
    const title = params.request.syncTitle?.trim() || `${params.brandName} Viral Clip`;

    return await persistSyncedVideoInD1({
      db: params.db,
      ownerId: params.ownerId,
      primaryWorkspaceId,
      cleanRunId,
      campaignId: safeCampaignId,
      title,
      niche: 'saas_global',
      market: 'US',
      locale: params.locale ?? 'en',
      fileUrl: primaryJob.mediaUrl,
      byteSize: 1,
      durationSec: primaryJob.fallbackDurationSec ?? 5,
      sha256: PRELIMINARY_SHA256,
      affiliateTargetUrl: params.request.syncAffiliateTargetUrl ?? params.productUrl ?? SOPHIA_BASE_URL,
      scriptSummary: params.request.syncScriptSummary ?? title,
      kolModel: primaryJob.modelId,
      estimatedCostCents: params.request.syncEstimatedCostCents ?? 0,
      cleanupPreliminaryArtifacts: false,
    });
  } catch {
    return undefined;
  }
}
