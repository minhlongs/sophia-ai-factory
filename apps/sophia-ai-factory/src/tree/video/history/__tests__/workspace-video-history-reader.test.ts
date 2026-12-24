import { describe, it, expect } from 'vitest';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import {
  readWorkspaceVideoHistory,
  loadApprovalExecutionEnrichments,
  resolveAuthorizedTenantIds,
  deriveDisplayStatus,
} from '../workspace-video-history-reader';

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS org_members (
    org_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'owner'
  );
  CREATE TABLE IF NOT EXISTS agent_campaign_approvals (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    campaign_id TEXT NOT NULL,
    niche TEXT NOT NULL,
    jurisdiction TEXT NOT NULL,
    approval_payload_hash TEXT NOT NULL,
    estimated_render_cost_cents INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending_ceo',
    payload_json TEXT,
    dispatch_json TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS affiliate_execution_runs (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    campaign_id TEXT NOT NULL,
    approval_id TEXT,
    idempotency_key TEXT NOT NULL,
    state TEXT NOT NULL,
    failure_reason TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS affiliate_media_artifacts (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    run_id TEXT NOT NULL,
    storage_key TEXT NOT NULL,
    media_type TEXT NOT NULL,
    byte_size INTEGER NOT NULL,
    duration_sec INTEGER,
    checksum_sha256 TEXT NOT NULL,
    is_fixture INTEGER NOT NULL DEFAULT 0,
    verified_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
`;

describe('workspace-video-history-reader', () => {
  it('resolves org_members + user_id, isolates other tenants, and maps blocked+artifact to rendered_pending_publish', async () => {
    const d1 = createFakeD1([SCHEMA_SQL]) as unknown as D1Database;
    const userId = 'rV5hP8jXEda0onJd7PPWIvcoki3pVDKZ';
    const orgId = '2f9b6ad2-5ee6-4e2f-86da-f1c4cc44996e';
    const otherOrgId = 'org_other_tenant_999';
    const mp4Url = 'https://v3b.fal.media/files/b/0ab6ea66/zGz4c-fx4YFT29bBQR0tp_output.mp4';

    await d1.prepare('INSERT INTO org_members (org_id, user_id, role) VALUES (?, ?, ?)').bind(orgId, userId, 'owner').run();

    await d1
      .prepare(
        `INSERT INTO agent_campaign_approvals
         (id, tenant_id, campaign_id, niche, jurisdiction, approval_payload_hash, status, payload_json, dispatch_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        'app_56f172d31f184223',
        orgId,
        'nvp_89ce7cc1078d43be',
        'saas_global',
        'GLOBAL',
        'hash_abc',
        'executed',
        JSON.stringify({ affiliateTargetUrl: 'https://linear.app/?ref=sophia', scriptBody: 'Hook line' }),
        JSON.stringify({ productName: 'Linear AI Workflow' }),
        1766000000000,
      )
      .run();

    await d1
      .prepare(
        `INSERT INTO affiliate_execution_runs
         (id, tenant_id, campaign_id, approval_id, idempotency_key, state, failure_reason, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        'run_fdf2dfa0bff2429bb4e5',
        orgId,
        'nvp_89ce7cc1078d43be',
        'app_56f172d31f184223',
        'idem_1',
        'blocked',
        'CREDENTIALS_MISSING',
        1766000001000,
        1766000005000,
        'run_other_tenant',
        otherOrgId,
        'nvp_other',
        null,
        'idem_2',
        'rendered',
        null,
        1766000002000,
        1766000006000,
      )
      .run();

    await d1
      .prepare(
        `INSERT INTO affiliate_media_artifacts
         (id, tenant_id, run_id, storage_key, media_type, byte_size, duration_sec, checksum_sha256, verified_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        'art_run_fdf2dfa0bff2429bb4e5',
        orgId,
        'run_fdf2dfa0bff2429bb4e5',
        mp4Url,
        'video/mp4',
        4200000,
        28,
        'sha_1',
        1766000004000,
        1766000004000,
        'art_other',
        otherOrgId,
        'run_other_tenant',
        'https://example.com/secret-other-tenant.mp4',
        'video/mp4',
        1000,
        10,
        'sha_2',
        1766000007000,
        1766000007000,
      )
      .run();

    const tenants = await resolveAuthorizedTenantIds(d1, userId);
    expect(tenants).toContain(userId);
    expect(tenants).toContain(orgId);
    expect(tenants).not.toContain(otherOrgId);

    const history = await readWorkspaceVideoHistory(d1, userId, { limit: 20 });
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      runId: 'run_fdf2dfa0bff2429bb4e5',
      campaignId: 'nvp_89ce7cc1078d43be',
      title: 'Linear AI Workflow',
      displayStatus: 'rendered_pending_publish',
      videoUrl: mp4Url,
      durationSec: 28,
      byteSize: 4200000,
      affiliateTargetUrl: 'https://linear.app/?ref=sophia',
    });

    const enrichments = await loadApprovalExecutionEnrichments(d1, [orgId], ['app_56f172d31f184223']);
    const enriched = enrichments.get('app_56f172d31f184223');
    expect(enriched?.latestRun?.displayStatus).toBe('rendered_pending_publish');
    expect(enriched?.artifact?.videoUrl).toBe(mp4Url);
  });

  it('gracefully returns empty array when Sun Tzu tables do not exist in minimal SQLite fixture', async () => {
    const minimalD1 = createFakeD1(['CREATE TABLE IF NOT EXISTS dummy (id TEXT PRIMARY KEY);']) as unknown as D1Database;
    const history = await readWorkspaceVideoHistory(minimalD1, 'user_1');
    expect(history).toEqual([]);
    expect(deriveDisplayStatus('blocked', true)).toBe('rendered_pending_publish');
    expect(deriveDisplayStatus('blocked', false)).toBe('blocked');
  });
});
