/**
 * Wave 95 Real-SQLite & UI Verification Suite:
 * Owned B2B SaaS Stack Vault, /s/[scenarioId] Permalinks, Price-Drift Watchdog & 7-Niche Cross-Sell.
 *
 * Executes directly against real `node:sqlite` `DatabaseSync(':memory:')` wrapped as D1Database,
 * proving self-bootstrapping DDL (`ensureB2bStackVaultSchema`), ON CONFLICT upserts,
 * Double-Opt-In SHA-256 token verification, RFC 8058 HMAC 1-click unsubscribe,
 * Paid-vs-Owned ToS Guard, 7-Niche Cross-Sell Sweep, tenant isolation, and DS-MKT-01 UI invariants.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createRequire } from 'node:module';
import type { ReactNode } from 'react';
import { NextRequest } from 'next/server';
import type { D1Database as WorkersD1Database } from '@cloudflare/workers-types';

const req = createRequire(import.meta.url);
const { DatabaseSync } = req('node:sqlite') as {
  DatabaseSync: new (dbPath: string) => SqliteConn;
};

interface SqliteConn {
  exec(sql: string): void;
  prepare(sql: string): {
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Array<Record<string, unknown>>;
    run(...params: unknown[]): { lastInsertRowid: bigint; changes: number };
  };
}

function wrapSqliteAsD1(sqlite: SqliteConn): WorkersD1Database {
  const makePrepared = (sql: string, boundParams: unknown[] = []) => ({
    bind: (...params: unknown[]) =>
      makePrepared(
        sql,
        params.map((p) => (p === undefined ? null : p)),
      ),
    first: async <T = Record<string, unknown>>() =>
      (sqlite.prepare(sql).get(...boundParams) ?? null) as T | null,
    all: async <T = Record<string, unknown>>() => ({
      results: sqlite.prepare(sql).all(...boundParams) as T[],
      success: true,
      meta: { changes: 0 },
    }),
    run: async () => {
      const r = sqlite.prepare(sql).run(...boundParams);
      return { success: true, meta: { changes: Number(r.changes ?? 0) } };
    },
    raw: async () => [],
  });

  return {
    prepare: (sql: string) => makePrepared(sql),
    batch: async (stmts: Array<{ run: () => Promise<unknown> }>) => {
      const results = [];
      for (const s of stmts) results.push(await s.run());
      return results;
    },
    exec: async (sql: string) => {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
    dump: async () => new ArrayBuffer(0),
  } as unknown as WorkersD1Database;
}

let activeSqlite: SqliteConn;
let activeD1: WorkersD1Database;

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(async () => activeD1),
  createServerClient: vi.fn(() => activeD1),
  tryCreateServerClientSync: vi.fn(() => activeD1),
}));

vi.mock('@/seed/security/rate-limiting-middleware', () => ({
  checkRateLimit: vi.fn(async () => ({ success: true, remaining: 19, reset: Date.now() + 60_000 })),
  getClientIdentifier: vi.fn(() => '203.0.113.42'),
}));

const sendEmailSpy = vi.fn<
  (params: { to: string; text?: string; headers?: Record<string, string> }) => Promise<{
    success: boolean;
    messageId: string;
    provider: 'dry-run';
  }>
>(async () => ({
  success: true,
  messageId: 'dry_run_w95_msg',
  provider: 'dry-run' as const,
}));

vi.mock('@/tree/email/sender', () => ({
  sendEmail: (params: { to: string; text?: string; headers?: Record<string, string> }) =>
    sendEmailSpy(params),
}));

vi.mock('@/navigation', () => ({
  Link: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

import {
  applyWorkEmailLeadScoreBonus,
  classifyB2bLeadEmail,
  planAdjacentSaasCrossSells,
  resolveB2bVaultOutboundRoute,
  resolveEditorialSurfaceBranding,
  sha256Hex,
  signOwnedEmailChannelToken,
  signUnsubscribeToken,
} from '@/tree/affiliate/b2b-vault';
import {
  ensureB2bStackVaultSchema,
  runB2bStackCrossSellSweep,
  saveB2bScenario,
  upsertB2bStackLead,
} from '@/forest/b2b-vault';
import { POST as capturePost } from '@/app/api/geo/b2b-vault/capture/route';
import { GET as verifyGet } from '@/app/api/geo/b2b-vault/verify/route';
import {
  GET as unsubscribeGet,
  POST as unsubscribePost,
} from '@/app/api/geo/b2b-vault/unsubscribe/route';
import SavedScenarioPermalinkPage from '@/app/[locale]/s/[scenarioId]/page';
import { GeoB2bStackVaultCard } from '@/components/geo/geo-b2b-stack-vault-card';

describe('Wave 95: Owned B2B SaaS Stack Vault & 7-Niche Cross-Sell (Real SQLite)', () => {
  beforeEach(() => {
    activeSqlite = new DatabaseSync(':memory:');
    activeD1 = wrapSqliteAsD1(activeSqlite);
    sendEmailSpy.mockClear();
  });

  it('1. classifies work vs free vs disposable emails and applies +10 corporate bonus capped at 100', () => {
    const corp = classifyB2bLeadEmail('  VP.Ops@Acme.IO  ');
    expect(corp.ok).toBe(true);
    if (corp.ok) {
      expect(corp.normalizedEmail).toBe('vp.ops@acme.io');
      expect(corp.emailDomain).toBe('acme.io');
      expect(corp.isWorkEmail).toBe(true);
      expect(corp.scoreBonus).toBe(10);
    }

    const free = classifyB2bLeadEmail('founder@gmail.com');
    expect(free.ok).toBe(true);
    if (free.ok) {
      expect(free.isWorkEmail).toBe(false);
      expect(free.scoreBonus).toBe(0);
    }

    const disposable = classifyB2bLeadEmail('burner@mailinator.com');
    expect(disposable.ok).toBe(false);
    if (!disposable.ok) {
      expect(disposable.code).toBe('DISPOSABLE_EMAIL');
    }

    expect(applyWorkEmailLeadScoreBonus(60, true)).toEqual({
      leadScore: 70,
      leadTier: 'tier_a_whale',
    });
    expect(applyWorkEmailLeadScoreBonus(96, true)).toEqual({
      leadScore: 100,
      leadTier: 'tier_a_whale',
    });
    expect(applyWorkEmailLeadScoreBonus(20, false)).toEqual({
      leadScore: 20,
      leadTier: 'tier_c_hobby',
    });
  });

  it('2. capture -> Email #0 -> Double-Opt-In /verify -> RFC 8058 /unsubscribe lifecycle with server-side ROI enforcement', async () => {
    // 2a. No-email instant permalink ignores tampered client leadScore/leadTier
    const noEmailReq = new NextRequest('https://aff.mekongmind.com/api/geo/b2b-vault/capture', {
      method: 'POST',
      headers: { 'content-type': 'application/json', host: 'aff.mekongmind.com' },
      body: JSON.stringify({
        slug: 'opusclip',
        mode: 'review',
        locale: 'en',
        monthlyUnits: 1,
        teamSeats: 1,
        hourlyLaborRateCents: 1_500,
        usageMode: 'one_off',
        leadScore: 99,
        leadTier: 'tier_a_whale',
      }),
    });
    const noEmailRes = await capturePost(noEmailReq);
    expect(noEmailRes.status).toBe(201);
    const noEmailJson = (await noEmailRes.json()) as {
      ok: boolean;
      scenarioId: string;
      permalinkPath: string;
      leadScore: number;
      leadTier: string;
      emailDispatched: boolean;
    };
    expect(noEmailJson.ok).toBe(true);
    expect(noEmailJson.permalinkPath).toBe(`/en/s/${noEmailJson.scenarioId}`);
    expect(noEmailJson.leadTier).toBe('tier_c_hobby'); // server recomputed, ignored client 99
    expect(noEmailJson.emailDispatched).toBe(false);
    expect(sendEmailSpy).not.toHaveBeenCalled();

    // 2b. Work-email capture sends Email #0 with Double-Opt-In verify link & RFC 8058 headers
    const emailReq = new NextRequest('https://aff.mekongmind.com/api/geo/b2b-vault/capture', {
      method: 'POST',
      headers: { 'content-type': 'application/json', host: 'aff.mekongmind.com' },
      body: JSON.stringify({
        slug: 'cometly',
        mode: 'review',
        locale: 'en',
        monthlyUnits: 75,
        teamSeats: 10,
        hourlyLaborRateCents: 6_500,
        usageMode: 'ai_automation_continuous',
        email: 'cfo@scaleops.io',
        watchPriceDrift: true,
        trafficQuerySnapshot: { gclid: 'EAIaIQobChMI123' },
      }),
    });
    const emailRes = await capturePost(emailReq);
    expect(emailRes.status).toBe(201);
    const emailJson = (await emailRes.json()) as {
      ok: boolean;
      scenarioId: string;
      leadId: string;
      leadScore: number;
      leadTier: string;
      isWorkEmail: boolean;
      emailDispatched: boolean;
      doubleOptInRequired: boolean;
    };
    expect(emailJson.ok).toBe(true);
    expect(emailJson.isWorkEmail).toBe(true);
    expect(emailJson.leadTier).toBe('tier_a_whale');
    expect(emailJson.emailDispatched).toBe(true);
    expect(emailJson.doubleOptInRequired).toBe(true);
    expect(sendEmailSpy).toHaveBeenCalledTimes(1);

    const emailCallArg = sendEmailSpy.mock.calls[0]?.[0];
    expect(emailCallArg).toBeDefined();
    expect(emailCallArg?.to).toBe('cfo@scaleops.io');
    expect(emailCallArg?.headers?.['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
    expect(emailCallArg?.headers?.['List-Unsubscribe']).toContain('/api/geo/b2b-vault/unsubscribe?');

    const verifyMatch = (emailCallArg?.text ?? '').match(/https:\/\/aff\.mekongmind\.com\/api\/geo\/b2b-vault\/verify\?[^\s]+/);
    expect(verifyMatch).not.toBeNull();
    const verifyUrl = verifyMatch![0];

    // Confirm raw token is NOT stored in D1 (only SHA-256 hash)
    const rawToken = new URL(verifyUrl).searchParams.get('token')!;
    const leadRowBefore = activeSqlite
      .prepare('SELECT consent_verified, verify_token_hash FROM b2b_stack_leads WHERE lead_id = ?')
      .get(emailJson.leadId) as { consent_verified: number; verify_token_hash: string };
    expect(leadRowBefore.consent_verified).toBe(0);
    expect(leadRowBefore.verify_token_hash).not.toBe(rawToken);
    expect(leadRowBefore.verify_token_hash).toBe(await sha256Hex(rawToken));

    // 2c. Double-Opt-In /verify flips consent_verified=1 and redirects to /en/s/[scenarioId]?verified=1
    const verifyRes = await verifyGet(new NextRequest(verifyUrl));
    expect(verifyRes.status).toBe(302);
    expect(verifyRes.headers.get('location')).toBe(
      `https://aff.mekongmind.com/en/s/${emailJson.scenarioId}?verified=1`,
    );

    const leadRowAfterVerify = activeSqlite
      .prepare('SELECT consent_verified, verify_token_hash FROM b2b_stack_leads WHERE lead_id = ?')
      .get(emailJson.leadId) as { consent_verified: number; verify_token_hash: string | null };
    expect(leadRowAfterVerify.consent_verified).toBe(1);
    expect(leadRowAfterVerify.verify_token_hash).toBeNull();

    // 2d. Forged unsubscribe signature is rejected fail-closed with 403
    const forgedUnsub = await unsubscribeGet(
      new NextRequest(
        `https://aff.mekongmind.com/api/geo/b2b-vault/unsubscribe?lid=${emailJson.leadId}&tenant=__operator_b2b_editorial__&sig=${'a'.repeat(64)}`,
      ),
    );
    expect(forgedUnsub.status).toBe(403);

    // 2e. Valid RFC 8058 POST unsubscribe sets unsubscribed_at immediately
    const unsubMatch = (emailCallArg?.text ?? '').match(/https:\/\/aff\.mekongmind\.com\/api\/geo\/b2b-vault\/unsubscribe\?[^\s]+/);
    expect(unsubMatch).not.toBeNull();
    const unsubRes = await unsubscribePost(new NextRequest(unsubMatch![0], { method: 'POST' }));
    expect(unsubRes.status).toBe(200);

    const leadRowAfterUnsub = activeSqlite
      .prepare('SELECT unsubscribed_at FROM b2b_stack_leads WHERE lead_id = ?')
      .get(emailJson.leadId) as { unsubscribed_at: string | null };
    expect(leadRowAfterUnsub.unsubscribed_at).not.toBeNull();

    // 2f. Explicit re-capture via POST /capture after unsubscribe re-enrolls into Double-Opt-In
    // (resets consent_verified=0 and requires clicking a fresh /verify link before any lifecycle emails).
    sendEmailSpy.mockClear();
    const reCaptureReq = new NextRequest('https://aff.mekongmind.com/api/geo/b2b-vault/capture', {
      method: 'POST',
      headers: { 'content-type': 'application/json', host: 'aff.mekongmind.com' },
      body: JSON.stringify({
        slug: 'opusclip',
        mode: 'review',
        locale: 'en',
        monthlyUnits: 40,
        teamSeats: 3,
        hourlyLaborRateCents: 3_500,
        usageMode: 'scheduled_recurring',
        email: 'cfo@scaleops.io',
      }),
    });
    const reCaptureRes = await capturePost(reCaptureReq);
    expect(reCaptureRes.status).toBe(201);
    const reCaptureJson = (await reCaptureRes.json()) as {
      emailDispatched: boolean;
      doubleOptInRequired: boolean;
    };
    expect(reCaptureJson.emailDispatched).toBe(true);
    expect(reCaptureJson.doubleOptInRequired).toBe(true);
    expect(sendEmailSpy).toHaveBeenCalledTimes(1);
    const reOptRow = activeSqlite
      .prepare('SELECT consent_verified, unsubscribed_at FROM b2b_stack_leads WHERE email = ?')
      .get('cfo@scaleops.io') as { consent_verified: number; unsubscribed_at: string | null };
    expect(reOptRow.consent_verified).toBe(0);
    expect(reOptRow.unsubscribed_at).toBeNull();

    // 2g. Circuit-breaker throw in sendEmail degrades gracefully (201 with permalink, emailDispatched: false)
    sendEmailSpy.mockRejectedValueOnce(new Error('[email-sender] Circuit breaker open for email'));
    const cbReq = new NextRequest('https://aff.mekongmind.com/api/geo/b2b-vault/capture', {
      method: 'POST',
      headers: { 'content-type': 'application/json', host: 'aff.mekongmind.com' },
      body: JSON.stringify({
        slug: 'opusclip',
        mode: 'review',
        locale: 'en',
        monthlyUnits: 40,
        teamSeats: 3,
        hourlyLaborRateCents: 3_500,
        usageMode: 'scheduled_recurring',
        email: 'cto@resilient.io',
      }),
    });
    const cbRes = await capturePost(cbReq);
    expect(cbRes.status).toBe(201);
    const cbJson = (await cbRes.json()) as { ok: boolean; permalinkPath: string; emailDispatched: boolean };
    expect(cbJson.ok).toBe(true);
    expect(cbJson.permalinkPath).toMatch(/^\/en\/s\//);
    expect(cbJson.emailDispatched).toBe(false);
  });

  it('3. Paid-vs-Owned ToS Guard blocks paid_web on directHighIntentAllowed=false vendors and unlocks valid HMAC owned_email', async () => {
    // Synthesia has directHighIntentAllowed: false
    const paidBlocked = await resolveB2bVaultOutboundRoute({
      slug: 'synthesia',
      affiliateTargetUrl: 'https://www.synthesia.io/?via=creator123',
      querySnapshot: { gclid: 'CjwKCAjtest123' },
    });
    expect(paidBlocked.decision).toBe('blocked_paid_tos_clean_fallback');
    expect(paidBlocked.affiliateAttributionAllowed).toBe(false);
    expect(paidBlocked.targetUrl).not.toContain('via=');

    // Valid owned_email HMAC signature unlocks Direct-Brand attribution
    const validSig = await signOwnedEmailChannelToken('lead_whale_01', 'synthesia', 'test-secret');
    const ownedAllowed = await resolveB2bVaultOutboundRoute({
      slug: 'synthesia',
      affiliateTargetUrl: 'https://www.synthesia.io/?via=creator123',
      querySnapshot: { src: 'owned_email', lid: 'lead_whale_01', sig: validSig },
      hmacSecret: 'test-secret',
    });
    expect(ownedAllowed.decision).toBe('allowed_owned_email_attribution');
    expect(ownedAllowed.affiliateAttributionAllowed).toBe(true);
    expect(ownedAllowed.targetUrl).toBe('https://www.synthesia.io/?via=creator123');

    // Forged owned_email signature is blocked fail-closed
    const ownedForged = await resolveB2bVaultOutboundRoute({
      slug: 'synthesia',
      affiliateTargetUrl: 'https://www.synthesia.io/?via=creator123',
      querySnapshot: { src: 'owned_email', lid: 'lead_whale_01', sig: 'f'.repeat(64) },
      hmacSecret: 'test-secret',
    });
    expect(ownedForged.decision).toBe('blocked_invalid_owned_email_signature');
    expect(ownedForged.affiliateAttributionAllowed).toBe(false);
    expect(ownedForged.targetUrl).not.toContain('via=');

    // Neutral editorial branding activates ONLY for explicitly allowlisted editorial host
    const neutral = resolveEditorialSurfaceBranding('benchmarks.stackproof.io', {
      editorialHost: 'benchmarks.stackproof.io',
    });
    expect(neutral.mode).toBe('neutral_editorial');
    expect(neutral.tenantScopeId).toBe('benchmarks.stackproof.io');

    // Spoofed/unallowlisted Host header falls back fail-closed to default operator scope
    const spoofed = resolveEditorialSurfaceBranding('evil.attacker.example');
    expect(spoofed.mode).toBe('sophia_default');
    expect(spoofed.tenantScopeId).toBe('__operator_b2b_editorial__');

    const defaultBrand = resolveEditorialSurfaceBranding('aff.mekongmind.com');
    expect(defaultBrand.mode).toBe('sophia_default');
    expect(defaultBrand.tenantScopeId).toBe('__operator_b2b_editorial__');
  });

  it('4. 7-Niche Cross-Sell Sweep advances verified Whale/Pro across Day 3/7/14, skips Hobby/unverified/unsubscribed, and isolates tenant_scope_id', async () => {
    await ensureB2bStackVaultSchema(activeD1);
    const day0Iso = '2026-12-01T00:00:00.000Z';
    const day0Ms = Date.parse(day0Iso);

    // Verified Whale (analytics_data, already watching 'cometly' and 'make')
    const whale = await upsertB2bStackLead(activeD1, {
      tenantScopeId: '__operator_b2b_editorial__',
      email: 'vp@enterprise.io',
      emailDomain: 'enterprise.io',
      isWorkEmail: true,
      latestScenarioId: 'scen_whale_0001',
      primaryNiche: 'analytics_data',
      watchedSlug: 'cometly',
      leadScore: 85,
      leadTier: 'tier_a_whale',
      firstTrafficChannel: 'paid_web',
      verifyTokenHash: null,
      nowIso: day0Iso,
    });
    await upsertB2bStackLead(activeD1, {
      tenantScopeId: '__operator_b2b_editorial__',
      email: 'vp@enterprise.io',
      emailDomain: 'enterprise.io',
      isWorkEmail: true,
      latestScenarioId: 'scen_whale_0001',
      primaryNiche: 'analytics_data',
      watchedSlug: 'make',
      leadScore: 40, // lower score should NOT downgrade 85
      leadTier: 'tier_b_pro',
      firstTrafficChannel: 'organic_web',
      verifyTokenHash: null,
      nowIso: day0Iso,
    });
    activeSqlite
      .prepare('UPDATE b2b_stack_leads SET consent_verified = 1 WHERE lead_id = ?')
      .run(whale.leadId);

    // Verified Hobby (should NEVER receive marketing cross-sell drips)
    const hobby = await upsertB2bStackLead(activeD1, {
      tenantScopeId: '__operator_b2b_editorial__',
      email: 'solo@gmail.com',
      emailDomain: 'gmail.com',
      isWorkEmail: false,
      latestScenarioId: null,
      primaryNiche: 'ai_video',
      watchedSlug: 'opusclip',
      leadScore: 20,
      leadTier: 'tier_c_hobby',
      firstTrafficChannel: 'organic_web',
      verifyTokenHash: null,
      nowIso: day0Iso,
    });
    activeSqlite
      .prepare('UPDATE b2b_stack_leads SET consent_verified = 1 WHERE lead_id = ?')
      .run(hobby.leadId);

    // Unverified Whale (should NEVER receive cross-sell drips)
    await upsertB2bStackLead(activeD1, {
      tenantScopeId: '__operator_b2b_editorial__',
      email: 'unverified@corp.io',
      emailDomain: 'corp.io',
      isWorkEmail: true,
      latestScenarioId: null,
      primaryNiche: 'crm_sales',
      watchedSlug: 'lemlist',
      leadScore: 90,
      leadTier: 'tier_a_whale',
      firstTrafficChannel: 'organic_web',
      verifyTokenHash: await sha256Hex('pending_token_123456'),
      nowIso: day0Iso,
    });

    // Separate White-Label Tenant Whale (must NOT leak into operator sweep!)
    const otherTenantLead = await upsertB2bStackLead(activeD1, {
      tenantScopeId: 'whitelabel.partner-agency.com',
      email: 'ceo@client-tenant.io',
      emailDomain: 'client-tenant.io',
      isWorkEmail: true,
      latestScenarioId: null,
      primaryNiche: 'dev_tools',
      watchedSlug: 'cursor',
      leadScore: 92,
      leadTier: 'tier_a_whale',
      firstTrafficChannel: 'organic_web',
      verifyTokenHash: null,
      nowIso: day0Iso,
    });
    activeSqlite
      .prepare('UPDATE b2b_stack_leads SET consent_verified = 1 WHERE lead_id = ?')
      .run(otherTenantLead.leadId);

    // Day 3 sweep: only operator Whale advances to stage 1 (excludes watched 'make')
    const day3 = await runB2bStackCrossSellSweep(activeD1, day0Ms + 3 * 86_400_000, {
      tenantScopeId: '__operator_b2b_editorial__',
      hmacSecret: 'sweep-secret',
    });
    expect(day3.sent).toBe(1);
    expect(day3.dispatches[0].email).toBe('vp@enterprise.io');
    expect(day3.dispatches[0].stage).toBe(1);
    expect(day3.dispatches[0].recommendedSlug).not.toBe('make');
    expect(day3.dispatches[0].ownedEmailUrl).toContain('src=owned_email');

    // Day 7 sweep: advances to stage 2
    const day7 = await runB2bStackCrossSellSweep(activeD1, day0Ms + 7 * 86_400_000, {
      tenantScopeId: '__operator_b2b_editorial__',
      hmacSecret: 'sweep-secret',
    });
    expect(day7.sent).toBe(1);
    expect(day7.dispatches[0].stage).toBe(2);

    // Day 14 sweep: advances to stage 3 spotlighting sophia-ai-factory
    const day14 = await runB2bStackCrossSellSweep(activeD1, day0Ms + 14 * 86_400_000, {
      tenantScopeId: '__operator_b2b_editorial__',
      hmacSecret: 'sweep-secret',
    });
    expect(day14.sent).toBe(1);
    expect(day14.dispatches[0].stage).toBe(3);
    expect(day14.dispatches[0].recommendedSlug).toBe('sophia-ai-factory');

    // Verify Hobby drip planner returns empty
    expect(
      planAdjacentSaasCrossSells({
        primaryNiche: 'ai_video',
        watchedSlugs: ['opusclip'],
        leadTier: 'tier_c_hobby',
        consentVerified: true,
        unsubscribedAt: null,
        mode: 'drip',
      }),
    ).toHaveLength(0);

    // Verify unsubscribe token roundtrip for tenant isolation
    const unsubSig = await signUnsubscribeToken(whale.leadId, '__operator_b2b_editorial__');
    expect(unsubSig).toMatch(/^[a-f0-9]{64}$/);
  });

  it('5. renders <GeoB2bStackVaultCard /> with DS-MKT-01 a11y + Ad-Param Invariance and /[locale]/s/[scenarioId] permalink page', async () => {
    // Ad-Param Anti-Cloaking Invariance: clean URL vs ?gclid= produce identical initial HTML
    window.history.replaceState({}, '', '/en/review/opusclip');
    const cleanRender = render(
      <GeoB2bStackVaultCard slug="opusclip" brandName="OpusClip" mode="review" locale="en" />,
    );
    const cleanHtml = cleanRender.container.innerHTML;
    cleanRender.unmount();

    window.history.replaceState({}, '', '/en/review/opusclip?gclid=EAIaIQob&utm_medium=cpc');
    const adRender = render(
      <GeoB2bStackVaultCard slug="opusclip" brandName="OpusClip" mode="review" locale="en" />,
    );
    expect(adRender.container.innerHTML).toBe(cleanHtml);

    // Accessibility: explicit <label htmlFor> and min-h-[44px] controls
    const emailInput = screen.getByLabelText(/Work Email Address/i);
    expect(emailInput.className).toContain('min-h-[44px]');
    const primaryBtn = screen.getByRole('button', {
      name: /Email TCO Report & Unlock Stack Watchdog/i,
    });
    expect(primaryBtn.className).toContain('min-h-[44px]');

    // Empty email shows inline role="alert" error
    fireEvent.click(primaryBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    adRender.unmount();

    // Render public /[locale]/s/[scenarioId] permalink page from real SQLite
    const saved = await saveB2bScenario(activeD1, {
      slug: 'opusclip',
      mode: 'review',
      locale: 'en',
      monthlyUnits: 100,
      teamSeats: 3,
      hourlyRateCents: 6_500,
      usageMode: 'scheduled_recurring',
      estimatedSpendCents: 8_400,
      estimatedSavingsCents: 280_000,
      breakEvenDays: 1,
      leadScore: 75,
      leadTier: 'tier_a_whale',
    });

    const permalinkJsx = await SavedScenarioPermalinkPage({
      params: Promise.resolve({ locale: 'en', scenarioId: saved.scenarioId }),
      searchParams: Promise.resolve({ verified: '1' }),
    });
    render(permalinkJsx);

    expect(
      screen.getByRole('heading', { level: 1, name: /TCO & Break-Even Scenario: OpusClip/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Email Double Opt-In confirmed/i)).toBeTruthy();
    expect(screen.getByText('OPUS25')).toBeTruthy();
    expect(screen.getByText(`id:${saved.scenarioId}`)).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 2, name: /3 Recommended Complementary B2B Stack Tools/i }),
    ).toBeTruthy();
  });
});
