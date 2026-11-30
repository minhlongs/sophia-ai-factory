// @vitest-environment node
import * as fs from 'node:fs';
import * as path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { NodeSqliteD1Database } from '@/seed/db/node-sqlite-d1';
import {
  AUTHORIZED_PILOT_WORKER_NAME,
  isPilotRuntimeEnabled,
  PILOT_POLICY_VERSION,
  type PilotEnvSource,
} from '@/seed/pilot/pilot-access-policy';
import { GET as handleShortlinkGet } from '@/app/api/r/[code]/route';
import {
  handleFirstValueGet,
  handleFirstValuePost,
  type FirstValueHttpDeps,
} from '../first-value-http-handler';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'migrations');

const BASE_MIGRATIONS = [
  '0515_first_value_reviews.sql',
];

const PILOT_MIGRATIONS = [
  '0517_customer_pilot_first_value.sql',
  '0518_brand_domain_registry.sql',
  '0519_pilot_support_requests.sql',
  '0520_pilot_affiliate_revenue_studio.sql',
  '0521_pilot_commercial_validation.sql',
  '0522_pilot_affiliate_performance_tenant_isolation.sql',
  '0523_pilot_feedback_status_reply.sql',
  '0524_pilot_feedback_screenshot.sql',
];

function createDatabase(includePilotSchema: boolean): NodeSqliteD1Database {
  const sqlite = new NodeSqliteD1Database(':memory:');
  const files = includePilotSchema
    ? [...BASE_MIGRATIONS, ...PILOT_MIGRATIONS]
    : [...BASE_MIGRATIONS];

  for (const file of files) {
    const fullPath = path.join(MIGRATIONS_DIR, file);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Missing required migration file: ${fullPath}`);
    }
    sqlite.exec(fs.readFileSync(fullPath, 'utf8'));
  }
  return sqlite;
}

function makePostRequest(body: Record<string, unknown>, idempotencyKey = 'idem_iso_1'): NextRequest {
  return new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/first-value', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'idempotency-key': idempotencyKey,
    },
    body: JSON.stringify(body),
  });
}

function makeGetRequest(orgId = 'org_prod_1'): NextRequest {
  return new NextRequest(
    `https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/first-value?orgId=${orgId}`,
    { method: 'GET' },
  );
}

function buildDeps(
  sqlite: NodeSqliteD1Database,
  pilotEnv: PilotEnvSource,
  overrides: Partial<FirstValueHttpDeps> = {},
): FirstValueHttpDeps {
  return {
    getD1: async () => sqlite as unknown as D1Database,
    getCurrentUser: async () => ({ id: 'usr_prod_1', email: 'ceo@customer.vn' }),
    verifyWorkspaceAccess: async (orgId) => orgId === 'org_prod_1',
    verifyCsrf: () => true,
    listByokProviders: async () => [],
    signingSecret: 'isolation-test-signing-secret-32-chars',
    pilotEnv,
    ...overrides,
  };
}

const PILOT_ACTION_PAYLOADS: ReadonlyArray<{
  readonly name: string;
  readonly body: Record<string, unknown>;
}> = [
  {
    name: 'accept_pilot_terms',
    body: {
      action: 'accept_pilot_terms',
      orgId: 'org_prod_1',
      policyVersion: PILOT_POLICY_VERSION,
      accepted: true,
    },
  },
  {
    name: 'submit_feedback',
    body: {
      action: 'submit_feedback',
      orgId: 'org_prod_1',
      rating: 5,
      category: 'other',
      comment: 'Should be blocked when pilot runtime is disabled',
    },
  },
  {
    name: 'submit_support_request',
    body: {
      action: 'submit_support_request',
      orgId: 'org_prod_1',
      requestType: 'support',
      subject: 'Need help',
      message: 'Should be blocked when pilot runtime is disabled',
    },
  },
  {
    name: 'save_affiliate_offer',
    body: {
      action: 'save_affiliate_offer',
      orgId: 'org_prod_1',
      vertical: 'saas',
      productName: 'SmartSuite',
      officialWebsiteUrl: 'https://smartsuite.com',
      referralUrl: 'https://smartsuite.com/?via=demo',
      commissionTerms: '30% recurring',
      targetAudience: 'Ops teams',
      targetMarket: 'US',
      productInfoSource: 'SmartSuite partner docs',
    },
  },
  {
    name: 'generate_affiliate_campaign',
    body: {
      action: 'generate_affiliate_campaign',
      orgId: 'org_prod_1',
      offerId: 'off_1',
      provenance: 'fixture_simulated',
    },
  },
  {
    name: 'approve_affiliate_campaign',
    body: {
      action: 'approve_affiliate_campaign',
      orgId: 'org_prod_1',
      campaignId: 'cmp_1',
      expectedVersion: 1,
      explicitUserAction: true,
    },
  },
  {
    name: 'record_partner_performance',
    body: {
      action: 'record_partner_performance',
      orgId: 'org_prod_1',
      campaignId: 'cmp_1',
      reportSource: 'Partner Portal Statement CSV',
      reportPeriod: '2026-11',
      externalRefId: 'stmt-2026-11-001',
      clicksCount: 10,
      signupsCount: 2,
      qualifiedConversions: 1,
      pendingCommissionUsd: 10,
      confirmedCommissionUsd: 25,
      currency: 'USD',
    },
  },
  {
    name: 'create_affiliate_shortlink',
    body: {
      action: 'create_affiliate_shortlink',
      orgId: 'org_prod_1',
      destinationUrl: 'https://smartsuite.com/?via=demo',
      ctaText: 'Try SmartSuite',
    },
  },
  {
    name: 'record_mp4_export',
    body: {
      action: 'record_mp4_export',
      orgId: 'org_prod_1',
      artifactId: 'fv_1',
      sha256Hex: 'a'.repeat(64),
      byteSize: 102400,
      durationSec: 15,
      width: 1080,
      height: 1920,
      ctaText: 'Try now',
      shortCode: 'abcdefghij',
      referralUrl: 'https://smartsuite.com/?via=demo',
    },
  },
  {
    name: 'record_manual_publish',
    body: {
      action: 'record_manual_publish',
      orgId: 'org_prod_1',
      platform: 'tiktok',
      publishedPostUrl: 'https://www.tiktok.com/@demo/video/1234567890',
    },
  },
  {
    name: 'create_review(live_provider)',
    body: {
      action: 'create_review',
      orgId: 'org_prod_1',
      missionId: 'mis_1',
      topic: 'AI productivity',
      audience: 'Founders',
      durationSec: 30,
      provenance: 'live_provider',
    },
  },
];

describe('P0 Pilot HTTP Feature Isolation (before-schema DATABASE_A & after-schema DATABASE_B)', () => {
  const prevPilotMode = process.env.SOPHIA_PILOT_MODE;
  const prevInviteOnly = process.env.PILOT_INVITE_ONLY;
  const prevWorkerName = process.env.CF_WORKER_NAME;
  const prevGlobalEnv = (globalThis as unknown as { __env?: Record<string, unknown> }).__env;

  afterEach(() => {
    if (prevPilotMode === undefined) delete process.env.SOPHIA_PILOT_MODE;
    else process.env.SOPHIA_PILOT_MODE = prevPilotMode;

    if (prevInviteOnly === undefined) delete process.env.PILOT_INVITE_ONLY;
    else process.env.PILOT_INVITE_ONLY = prevInviteOnly;

    if (prevWorkerName === undefined) delete process.env.CF_WORKER_NAME;
    else process.env.CF_WORKER_NAME = prevWorkerName;

    (globalThis as unknown as { __env?: Record<string, unknown> }).__env = prevGlobalEnv;
  });

  it('isPilotRuntimeEnabled() fails closed for unset, false, non-exact case/whitespace, malformed, conflicting, and prod worker identity', () => {
    expect(isPilotRuntimeEnabled({})).toBe(false);
    expect(isPilotRuntimeEnabled({ SOPHIA_PILOT_MODE: '' })).toBe(false);
    expect(isPilotRuntimeEnabled({ SOPHIA_PILOT_MODE: 'false' })).toBe(false);
    expect(isPilotRuntimeEnabled({ SOPHIA_PILOT_MODE: '1' })).toBe(false);
    expect(isPilotRuntimeEnabled({ SOPHIA_PILOT_MODE: 'yes' })).toBe(false);
    expect(isPilotRuntimeEnabled({ SOPHIA_PILOT_MODE: 'enabled' })).toBe(false);
    expect(isPilotRuntimeEnabled({ SOPHIA_PILOT_MODE: 'TRUE' })).toBe(false);
    expect(isPilotRuntimeEnabled({ SOPHIA_PILOT_MODE: ' true ' })).toBe(false);
    expect(isPilotRuntimeEnabled({ SOPHIA_PILOT_MODE: 'True' })).toBe(false);
    expect(isPilotRuntimeEnabled({ SOPHIA_PILOT_MODE: ' TRUE ' })).toBe(false);
    expect(isPilotRuntimeEnabled({ PILOT_INVITE_ONLY: 'false' })).toBe(false);
    expect(isPilotRuntimeEnabled({ PILOT_INVITE_ONLY: 'true', SOPHIA_PILOT_MODE: 'false' })).toBe(false);
    expect(
      isPilotRuntimeEnabled({ CF_WORKER_NAME: 'sophia-ai-factory', SOPHIA_PILOT_MODE: 'true' }),
    ).toBe(false);
    expect(isPilotRuntimeEnabled({ SOPHIA_PILOT_MODE: 'true' })).toBe(false);
    expect(
      isPilotRuntimeEnabled({
        CF_WORKER_NAME: AUTHORIZED_PILOT_WORKER_NAME,
        SOPHIA_PILOT_MODE: 'true',
      }),
    ).toBe(true);
  });

  for (const dbVariant of [
    { label: 'DATABASE_A (before Pilot schema 0517-0524)', includePilotSchema: false },
    { label: 'DATABASE_B (after Pilot schema 0517-0524)', includePilotSchema: true },
  ]) {
    describe(dbVariant.label, () => {
      it('denies all Pilot actions with HTTP 403 PILOT_RUNTIME_DISABLED across unset, false, malformed, non-exact, conflicting, and prod worker flags', async () => {
        const sqlite = createDatabase(dbVariant.includePilotSchema);
        const disabledEnvs: ReadonlyArray<{ readonly label: string; readonly env: PilotEnvSource }> = [
          { label: 'unset', env: {} },
          { label: 'false', env: { SOPHIA_PILOT_MODE: 'false' } },
          { label: 'malformed:1', env: { SOPHIA_PILOT_MODE: '1' } },
          { label: 'malformed:yes', env: { SOPHIA_PILOT_MODE: 'yes' } },
          { label: 'malformed:enabled', env: { SOPHIA_PILOT_MODE: 'enabled' } },
          { label: 'wrong-case:TRUE', env: { SOPHIA_PILOT_MODE: 'TRUE' } },
          { label: 'whitespace: true ', env: { SOPHIA_PILOT_MODE: ' true ' } },
          { label: 'wrong-case:True', env: { SOPHIA_PILOT_MODE: 'True' } },
          {
            label: 'conflicting:PILOT_INVITE_ONLY=false',
            env: { PILOT_INVITE_ONLY: 'false' },
          },
          {
            label: 'prod-worker-override',
            env: { CF_WORKER_NAME: 'sophia-ai-factory', SOPHIA_PILOT_MODE: 'true' },
          },
        ];

        for (const { env } of disabledEnvs) {
          const deps = buildDeps(sqlite, env);
          for (const actionCase of PILOT_ACTION_PAYLOADS) {
            const res = await handleFirstValuePost(makePostRequest(actionCase.body), deps);
            expect(res.status, `${actionCase.name} should return 403`).toBe(403);
            const json = (await res.json()) as { code?: string };
            expect(json.code, `${actionCase.name} should return PILOT_RUNTIME_DISABLED`).toBe(
              'PILOT_RUNTIME_DISABLED',
            );
          }
        }

        if (dbVariant.includePilotSchema) {
          const d1 = sqlite as unknown as D1Database;
          for (const table of [
            'pilot_consents',
            'pilot_feedback',
            'pilot_support_requests',
            'pilot_affiliate_offers',
            'pilot_affiliate_links',
          ]) {
            const row = await d1
              .prepare(`SELECT COUNT(*) AS cnt FROM ${table}`)
              .first<{ cnt: number }>();
            expect(row?.cnt ?? 0, `${table} must have 0 rows when Pilot is disabled`).toBe(0);
          }
        }
      });

      it('denies invited users and admins when Pilot runtime is disabled, denies unauthenticated and cross-tenant requests', async () => {
        const sqlite = createDatabase(dbVariant.includePilotSchema);

        // Unauthenticated
        const unauthDeps = buildDeps(sqlite, {}, { getCurrentUser: async () => null });
        const unauthRes = await handleFirstValuePost(
          makePostRequest({ action: 'accept_pilot_terms', orgId: 'org_prod_1', accepted: true }),
          unauthDeps,
        );
        expect(unauthRes.status).toBe(401);

        // Invited user with runtime disabled (conflicting PILOT_ALLOWED_EMAILS + PILOT_INVITE_ONLY=false)
        const invitedDeps = buildDeps(
          sqlite,
          {
            SOPHIA_PILOT_MODE: 'false',
            PILOT_INVITE_ONLY: 'false',
            PILOT_ALLOWED_EMAILS: 'ceo@customer.vn',
          },
          { getCurrentUser: async () => ({ id: 'usr_invited', email: 'ceo@customer.vn' }) },
        );
        const invitedRes = await handleFirstValuePost(
          makePostRequest({
            action: 'accept_pilot_terms',
            orgId: 'org_prod_1',
            policyVersion: PILOT_POLICY_VERSION,
            accepted: true,
          }),
          invitedDeps,
        );
        expect(invitedRes.status).toBe(403);
        expect(((await invitedRes.json()) as { code?: string }).code).toBe('PILOT_RUNTIME_DISABLED');

        // Admin user with runtime disabled
        const adminDeps = buildDeps(
          sqlite,
          { SOPHIA_PILOT_MODE: 'false' },
          {
            getCurrentUser: async () =>
              ({ id: 'usr_admin', email: 'admin@sophia.vn', role: 'admin' }) as unknown as {
                id: string;
                email: string;
              },
          },
        );
        const adminRes = await handleFirstValuePost(
          makePostRequest({ action: 'submit_feedback', orgId: 'org_prod_1', rating: 5, category: 'other', comment: 'Admin probe' }),
          adminDeps,
        );
        expect(adminRes.status).toBe(403);
        expect(((await adminRes.json()) as { code?: string }).code).toBe('PILOT_RUNTIME_DISABLED');

        // Cross-tenant request
        const crossTenantDeps = buildDeps(
          sqlite,
          { SOPHIA_PILOT_MODE: 'true', CF_WORKER_NAME: AUTHORIZED_PILOT_WORKER_NAME },
          { verifyWorkspaceAccess: async () => false },
        );
        const crossTenantRes = await handleFirstValuePost(
          makePostRequest({
            action: 'accept_pilot_terms',
            orgId: 'org_other_tenant',
            policyVersion: PILOT_POLICY_VERSION,
            accepted: true,
          }),
          crossTenantDeps,
        );
        expect(crossTenantRes.status).toBe(403);
      });

      it('preserves non-Pilot First Value GET and stateless preview actions without touching pilot tables', async () => {
        const sqlite = createDatabase(dbVariant.includePilotSchema);
        const deps = buildDeps(sqlite, { SOPHIA_PILOT_MODE: 'false' });

        const getRes = await handleFirstValueGet(makeGetRequest('org_prod_1'), deps);
        expect(getRes.status).toBe(200);
        const getJson = (await getRes.json()) as {
          pilot: unknown;
          affiliateStudio: unknown;
          orgId: string;
        };
        expect(getJson.orgId).toBe('org_prod_1');
        expect(getJson.pilot).toBeNull();
        expect(getJson.affiliateStudio).toBeNull();

        const previewRes = await handleFirstValuePost(
          makePostRequest({
            action: 'fixture_preview',
            orgId: 'org_prod_1',
            topic: 'Non-pilot SaaS launch',
            audience: 'SMBs',
            durationSec: 30,
          }),
          deps,
        );
        expect(previewRes.status).toBe(200);
      });
    });
  }

  it('allows authorized Pilot environment (SOPHIA_PILOT_MODE=true + CF_WORKER_NAME=sophia-ai-factory-pilot) and invited user on DATABASE_B', async () => {
    const sqlite = createDatabase(true);
    const pilotEnv: PilotEnvSource = {
      SOPHIA_PILOT_MODE: 'true',
      CF_WORKER_NAME: AUTHORIZED_PILOT_WORKER_NAME,
      PILOT_INVITE_ONLY: 'true',
      PILOT_ALLOWED_EMAILS: 'ceo@customer.vn',
    };
    const deps = buildDeps(sqlite, pilotEnv);

    const consentRes = await handleFirstValuePost(
      makePostRequest({
        action: 'accept_pilot_terms',
        orgId: 'org_prod_1',
        policyVersion: PILOT_POLICY_VERSION,
        accepted: true,
      }),
      deps,
    );
    expect(consentRes.status).toBe(200);

    const getRes = await handleFirstValueGet(makeGetRequest('org_prod_1'), deps);
    expect(getRes.status).toBe(200);
    const getJson = (await getRes.json()) as { pilot: { consentAccepted: boolean } | null };
    expect(getJson.pilot?.consentAccepted).toBe(true);
  });

  it('GET /api/r/[code] NEVER resolves pilot_affiliate_links or inserts pilot_affiliate_clicks when Pilot is disabled on DATABASE_B, and preserves non-Pilot redirect', async () => {
    const sqlite = createDatabase(true);
    const d1 = sqlite as unknown as D1Database;

    // Populate pilot_affiliate_links directly on DATABASE_B
    await d1
      .prepare(
        `INSERT INTO pilot_affiliate_links (
          id, org_id, user_id, artifact_id, short_code, destination_url,
          cta_text, network_hint, sub_id, disclosure_tag, created_at_iso, updated_at_iso
        ) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        'lnk_pilot_iso_1',
        'org_prod_1',
        'usr_prod_1',
        'abcdefghij',
        'https://pilot-only-merchant.example.com/offer',
        'Pilot Offer',
        'custom',
        'sub_pilot_1',
        '#ad',
        '2026-11-30T00:00:00.000Z',
        '2026-11-30T00:00:00.000Z',
      )
      .run();

    (globalThis as unknown as { __env?: Record<string, unknown> }).__env = { DB: d1 };

    // 1. Pilot disabled (SOPHIA_PILOT_MODE unset) -> must NOT resolve pilot link or record click
    delete process.env.SOPHIA_PILOT_MODE;
    delete process.env.CF_WORKER_NAME;
    process.env.PILOT_INVITE_ONLY = 'false';

    const prodReq = new NextRequest(
      'https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/r/abcdefghij',
      {
        method: 'GET',
        headers: { 'user-agent': 'Mozilla/5.0', 'cf-connecting-ip': '203.0.113.10' },
      },
    );
    const prodRes = await handleShortlinkGet(prodReq, { params: { code: 'abcdefghij' } });
    expect(prodRes.status).toBe(302);
    expect(prodRes.headers.get('location')).not.toContain('pilot-only-merchant.example.com');

    // 1b. Production Worker identity with SOPHIA_PILOT_MODE='true' -> still must NOT resolve pilot link
    process.env.CF_WORKER_NAME = 'sophia-ai-factory';
    process.env.SOPHIA_PILOT_MODE = 'true';
    const prodWorkerRes = await handleShortlinkGet(prodReq, { params: { code: 'abcdefghij' } });
    expect(prodWorkerRes.status).toBe(302);
    expect(prodWorkerRes.headers.get('location')).not.toContain('pilot-only-merchant.example.com');

    const clicksWhenDisabled = await d1
      .prepare('SELECT COUNT(*) AS cnt FROM pilot_affiliate_clicks')
      .first<{ cnt: number }>();
    expect(clicksWhenDisabled?.cnt ?? 0).toBe(0);

    // 2. Pilot enabled (SOPHIA_PILOT_MODE='true' on pilot worker) -> resolves pilot link and records click
    process.env.CF_WORKER_NAME = 'sophia-ai-factory-pilot';
    process.env.SOPHIA_PILOT_MODE = 'true';
    const pilotReq = new NextRequest(
      'https://sophia-ai-factory-pilot.agencyos-openclaw.workers.dev/api/r/abcdefghij',
      {
        method: 'GET',
        headers: { 'user-agent': 'Mozilla/5.0', 'cf-connecting-ip': '203.0.113.11' },
      },
    );
    const pilotRes = await handleShortlinkGet(pilotReq, { params: { code: 'abcdefghij' } });
    expect(pilotRes.status).toBe(302);
    expect(pilotRes.headers.get('location')).toContain('pilot-only-merchant.example.com');

    const clicksWhenEnabled = await d1
      .prepare('SELECT COUNT(*) AS cnt FROM pilot_affiliate_clicks')
      .first<{ cnt: number }>();
    expect(clicksWhenEnabled?.cnt ?? 0).toBe(1);
  });

  describe('Positive Runtime Identity — 8 Adversarial Regression Tests', () => {
    it('1. Pilot mode "true" + undefined CF_WORKER_NAME -> denied', async () => {
      const env: PilotEnvSource = { SOPHIA_PILOT_MODE: 'true' };
      expect(isPilotRuntimeEnabled(env)).toBe(false);

      const sqlite = createDatabase(true);
      const res = await handleFirstValuePost(
        makePostRequest({
          action: 'accept_pilot_terms',
          orgId: 'org_prod_1',
          policyVersion: PILOT_POLICY_VERSION,
          accepted: true,
        }),
        buildDeps(sqlite, env),
      );
      expect(res.status).toBe(403);
      expect(((await res.json()) as { code?: string }).code).toBe('PILOT_RUNTIME_DISABLED');
    });

    it('2. Pilot mode "true" + empty "" CF_WORKER_NAME -> denied', async () => {
      const env: PilotEnvSource = { SOPHIA_PILOT_MODE: 'true', CF_WORKER_NAME: '' };
      expect(isPilotRuntimeEnabled(env)).toBe(false);

      const sqlite = createDatabase(true);
      const res = await handleFirstValuePost(
        makePostRequest({
          action: 'accept_pilot_terms',
          orgId: 'org_prod_1',
          policyVersion: PILOT_POLICY_VERSION,
          accepted: true,
        }),
        buildDeps(sqlite, env),
      );
      expect(res.status).toBe(403);
      expect(((await res.json()) as { code?: string }).code).toBe('PILOT_RUNTIME_DISABLED');
    });

    it('3. Pilot mode "true" + unknown "sophia-other-worker" -> denied', async () => {
      const env: PilotEnvSource = {
        SOPHIA_PILOT_MODE: 'true',
        CF_WORKER_NAME: 'sophia-other-worker',
      };
      expect(isPilotRuntimeEnabled(env)).toBe(false);

      const sqlite = createDatabase(true);
      const res = await handleFirstValuePost(
        makePostRequest({
          action: 'accept_pilot_terms',
          orgId: 'org_prod_1',
          policyVersion: PILOT_POLICY_VERSION,
          accepted: true,
        }),
        buildDeps(sqlite, env),
      );
      expect(res.status).toBe(403);
      expect(((await res.json()) as { code?: string }).code).toBe('PILOT_RUNTIME_DISABLED');
    });

    it('4. Pilot mode "true" + malformed " sophia-ai-factory-pilot " / "SOPHIA-AI-FACTORY-PILOT" -> denied', async () => {
      const malformedEnvs: readonly PilotEnvSource[] = [
        { SOPHIA_PILOT_MODE: 'true', CF_WORKER_NAME: ' sophia-ai-factory-pilot ' },
        { SOPHIA_PILOT_MODE: 'true', CF_WORKER_NAME: 'SOPHIA-AI-FACTORY-PILOT' },
      ];
      const sqlite = createDatabase(true);

      for (const env of malformedEnvs) {
        expect(isPilotRuntimeEnabled(env)).toBe(false);
        const res = await handleFirstValuePost(
          makePostRequest({
            action: 'accept_pilot_terms',
            orgId: 'org_prod_1',
            policyVersion: PILOT_POLICY_VERSION,
            accepted: true,
          }),
          buildDeps(sqlite, env),
        );
        expect(res.status).toBe(403);
        expect(((await res.json()) as { code?: string }).code).toBe('PILOT_RUNTIME_DISABLED');
      }
    });

    it('5. Pilot mode "true" + conflicting env (CF_WORKER_NAME: "sophia-ai-factory", PILOT_INVITE_ONLY: "false") -> denied', async () => {
      const env: PilotEnvSource = {
        SOPHIA_PILOT_MODE: 'true',
        CF_WORKER_NAME: 'sophia-ai-factory',
        PILOT_INVITE_ONLY: 'false',
      };
      expect(isPilotRuntimeEnabled(env)).toBe(false);

      const sqlite = createDatabase(true);
      const res = await handleFirstValuePost(
        makePostRequest({
          action: 'accept_pilot_terms',
          orgId: 'org_prod_1',
          policyVersion: PILOT_POLICY_VERSION,
          accepted: true,
        }),
        buildDeps(sqlite, env),
      );
      expect(res.status).toBe(403);
      expect(((await res.json()) as { code?: string }).code).toBe('PILOT_RUNTIME_DISABLED');
    });

    it('6. Pilot mode "true" + verified Production identity (CF_WORKER_NAME: "sophia-ai-factory") -> denied', async () => {
      const env: PilotEnvSource = {
        SOPHIA_PILOT_MODE: 'true',
        CF_WORKER_NAME: 'sophia-ai-factory',
      };
      expect(isPilotRuntimeEnabled(env)).toBe(false);

      const sqlite = createDatabase(true);
      const res = await handleFirstValuePost(
        makePostRequest({
          action: 'accept_pilot_terms',
          orgId: 'org_prod_1',
          policyVersion: PILOT_POLICY_VERSION,
          accepted: true,
        }),
        buildDeps(sqlite, env),
      );
      expect(res.status).toBe(403);
      expect(((await res.json()) as { code?: string }).code).toBe('PILOT_RUNTIME_DISABLED');
    });

    it('7. Pilot mode "true" + verified authorized Pilot identity (CF_WORKER_NAME: "sophia-ai-factory-pilot") -> allowed', async () => {
      const env: PilotEnvSource = {
        SOPHIA_PILOT_MODE: 'true',
        CF_WORKER_NAME: AUTHORIZED_PILOT_WORKER_NAME,
        PILOT_INVITE_ONLY: 'true',
        PILOT_ALLOWED_EMAILS: 'ceo@customer.vn',
      };
      expect(isPilotRuntimeEnabled(env)).toBe(true);

      const sqlite = createDatabase(true);
      const res = await handleFirstValuePost(
        makePostRequest({
          action: 'accept_pilot_terms',
          orgId: 'org_prod_1',
          policyVersion: PILOT_POLICY_VERSION,
          accepted: true,
        }),
        buildDeps(sqlite, env),
      );
      expect(res.status).toBe(200);
    });

    it('8. Direct HTTP Pilot request with all Pilot tables present (NodeSqliteD1Database) but runtime disabled -> denied with 0 rows written', async () => {
      const sqlite = createDatabase(true);
      const d1 = sqlite as unknown as D1Database;
      const disabledEnv: PilotEnvSource = {
        SOPHIA_PILOT_MODE: 'true',
        CF_WORKER_NAME: 'sophia-ai-factory',
      };
      const deps = buildDeps(sqlite, disabledEnv);

      for (const actionCase of PILOT_ACTION_PAYLOADS) {
        const res = await handleFirstValuePost(makePostRequest(actionCase.body), deps);
        expect(res.status, `${actionCase.name} must return 403`).toBe(403);
        expect(((await res.json()) as { code?: string }).code).toBe('PILOT_RUNTIME_DISABLED');
      }

      for (const table of [
        'pilot_consents',
        'pilot_feedback',
        'pilot_support_requests',
        'pilot_affiliate_offers',
        'pilot_affiliate_links',
        'pilot_affiliate_clicks',
      ]) {
        const row = await d1
          .prepare(`SELECT COUNT(*) AS cnt FROM ${table}`)
          .first<{ cnt: number }>();
        expect(row?.cnt ?? 0, `${table} must have 0 rows when runtime is disabled`).toBe(0);
      }
    });
  });
});
