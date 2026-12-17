/**
 * Wave B — Sun Tzu Nodes 1 & 4: Persona-Offer Fit, Proof Card Cache,
 * Hybrid 12s/48s A-Roll Extraction & Non-Blocking fal.ai Compose Tests
 *
 * @module tree/video/persona/__tests__/suntzu-wave-b-persona-hybrid-render.test
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import type { PersonaProfile } from '@/seed/types/persona-profile';
import {
  assertPersonaOfferFit,
  findAnchorStackMatch,
} from '@/tree/video/persona/persona-offer-fit';
import { loadPersonaProfileById } from '@/tree/video/persona/persona-reader';
import {
  extractHybridARollScript,
  HYBRID_AROLL_MAX_WORDS,
} from '@/tree/video/render/hybrid-aroll-extractor';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { synthesizeNicheScript } from '@/tree/video/render/niche-script-synthesizer';
import {
  computeProofCardCacheNamespace,
  getCachedOrExtractSaasProofCard,
  normalizeProofCardUrl,
  PROOF_CARD_CACHE_TTL_MS,
} from '@/land/factory/url-to-revenue/saas-proof-card-cache';
import {
  pollFalComposeStatusOnce,
  submitFalComposeJob,
} from '@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer';

const TENANT_SETTINGS_DDL = `
CREATE TABLE IF NOT EXISTS tenant_settings (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  namespace TEXT NOT NULL,
  value TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(tenant_id, namespace)
);
`;

function makePersona(overrides: Partial<PersonaProfile> = {}): PersonaProfile {
  return {
    id: 'pers_1',
    tenantId: 'ws_1',
    slug: 'minh-devtools',
    displayName: 'Minh DevTools',
    niche: 'devtools_b2b_saas',
    heygenAvatarLookId: 'look_abc',
    elevenlabsVoiceId: 'voice_clone_123',
    anchorStack: [
      {
        id: 'offer_linear',
        name: 'Linear',
        category: 'Issue Tracking',
        tagline: 'Fast issue tracking',
        trackLinkId: 'Ab12Cd34',
        destinationUrl: 'https://linear.app/pricing',
        vanityCoupon: 'MINH20',
        recurringPct: 30,
        network: 'partnerstack',
      },
    ],
    contrarianThesis: 'Stop paying $99/seat for slow legacy Jira boards.',
    toneRules: { voiceStyle: 'direct, punchy' },
    productionMode: true,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Wave B — Node 1: Persona-Offer Fit & Anchor Stack Hydration', () => {
  it('blocks hard niche mismatch (SaaS DevTools persona vs crypto_global offer and vice versa)', () => {
    const saasPersona = makePersona({ niche: 'devtools_b2b_saas' });
    const cryptoConflict = assertPersonaOfferFit(saasPersona, 'crypto_global');
    expect(cryptoConflict.ok).toBe(false);
    if (!cryptoConflict.ok) {
      expect(cryptoConflict.code).toBe('PERSONA_NICHE_MISMATCH');
    }
    expect(assertPersonaOfferFit(saasPersona, 'saas_global')).toEqual({ ok: true });
    expect(assertPersonaOfferFit(makePersona({ niche: 'dev_tools' }), 'crypto_global').ok).toBe(false);
    expect(assertPersonaOfferFit(makePersona({ niche: 'no_code' }), 'crypto_global').ok).toBe(false);

    const cryptoPersona = makePersona({ displayName: 'Alex Web3', niche: 'crypto_defi' });
    const saasConflict = assertPersonaOfferFit(cryptoPersona, 'saas_global');
    expect(saasConflict.ok).toBe(false);
    expect(assertPersonaOfferFit(cryptoPersona, 'crypto_global')).toEqual({ ok: true });

    const generalPersona = makePersona({ niche: 'creator_general' });
    expect(assertPersonaOfferFit(generalPersona, 'saas_global')).toEqual({ ok: true });
    expect(assertPersonaOfferFit(generalPersona, 'crypto_global')).toEqual({ ok: true });
  });

  it('hydrates anchor stack metadata by offerId, productName, or hostname', async () => {
    const persona = makePersona();

    const byId = findAnchorStackMatch(persona, { offerId: 'offer_linear' });
    expect(byId?.vanityCoupon).toBe('MINH20');
    expect(byId?.recurringPct).toBe(30);
    expect(byId?.network).toBe('partnerstack');
    expect(byId?.trackLinkId).toBe('Ab12Cd34');

    const byName = findAnchorStackMatch(persona, { productName: 'linear' });
    expect(byName?.item.id).toBe('offer_linear');

    const byHost = findAnchorStackMatch(persona, { productUrl: 'https://www.linear.app/features' });
    expect(byHost?.item.id).toBe('offer_linear');

    expect(findAnchorStackMatch(persona, { productName: 'Unmatched' })).toBeNull();
    expect(findAnchorStackMatch(makePersona({ anchorStack: [] }), { offerId: 'offer_linear' })).toBeNull();

    // Verify loadPersonaProfileById D1 reader
    const fakePersonaDb = createFakeD1([
      `CREATE TABLE persona_profiles (
        id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, slug TEXT NOT NULL,
        display_name TEXT NOT NULL, niche TEXT NOT NULL,
        heygen_avatar_look_id TEXT, elevenlabs_voice_id TEXT,
        anchor_stack_json TEXT NOT NULL, contrarian_thesis TEXT NOT NULL,
        tone_rules_json TEXT NOT NULL, production_mode INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );`,
    ]);
    fakePersonaDb._db
      .prepare(
        `INSERT INTO persona_profiles VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        'pers_1', 'ws_1', 'minh-devtools', 'Minh DevTools', 'devtools_b2b_saas',
        'look_abc', 'voice_clone_123', JSON.stringify(persona.anchorStack),
        persona.contrarianThesis, JSON.stringify(persona.toneRules), 1,
        '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z',
      );
    const loaded = await loadPersonaProfileById(
      fakePersonaDb as unknown as D1Database,
      'ws_1',
      'pers_1',
    );
    expect(loaded?.displayName).toBe('Minh DevTools');
    expect(loaded?.productionMode).toBe(true);
    expect(loaded?.anchorStack).toHaveLength(1);
    expect(
      await loadPersonaProfileById(fakePersonaDb as unknown as D1Database, 'ws_other', 'pers_1'),
    ).toBeNull();
  });

  it('caches SaasProofCard in D1 tenant_settings for 7 days and gracefully degrades on fetch failure', async () => {
    const fake = createFakeD1([TENANT_SETTINGS_DDL]);
    const db = fake as unknown as D1Database;
    const nowMs = Date.UTC(2026, 11, 17, 12, 0, 0);

    expect(normalizeProofCardUrl('https://Linear.app/pricing/?ref=abc#top')).toBe(
      'https://linear.app/pricing',
    );
    expect(normalizeProofCardUrl('not-a-url')).toBeNull();
    const ns = await computeProofCardCacheNamespace('https://linear.app/pricing');
    expect(ns).toMatch(/^proof_card:[a-f0-9]{32}$/);

    const mockFetch = vi.fn(async () =>
      new Response(
        `<html><head><title>Linear — Issue Tracking</title></head><body>
          <h1>Build products faster</h1>
          <p>Free plan available. Pro starts at $10/month with 14-day free trial.</p>
          <ul><li>Create a workspace</li><li>Import issues in one click</li><li>Ship sprints automatically</li></ul>
        </body></html>`,
        { status: 200, headers: { 'content-type': 'text/html' } },
      ),
    );

    // 1st call: live extract + store in D1
    const first = await getCachedOrExtractSaasProofCard({
      db,
      tenantId: 'ws_1',
      productUrl: 'https://linear.app/pricing?utm=1',
      nowMs,
      extractOptions: { fetchImpl: mockFetch as never },
    });
    expect(first.cacheHit).toBe(false);
    expect(first.card?.title).toContain('Linear');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // 2nd call within 7 days: D1 cache hit, zero network calls
    const second = await getCachedOrExtractSaasProofCard({
      db,
      tenantId: 'ws_1',
      productUrl: 'https://linear.app/pricing',
      nowMs: nowMs + 2 * 24 * 3_600_000,
      extractOptions: { fetchImpl: mockFetch as never },
    });
    expect(second.cacheHit).toBe(true);
    expect(second.card?.title).toContain('Linear');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // 3rd call after 7-day TTL expires: re-extracts
    const third = await getCachedOrExtractSaasProofCard({
      db,
      tenantId: 'ws_1',
      productUrl: 'https://linear.app/pricing',
      nowMs: nowMs + PROOF_CARD_CACHE_TTL_MS + 1000,
      extractOptions: { fetchImpl: mockFetch as never },
    });
    expect(third.cacheHit).toBe(false);
    expect(mockFetch).toHaveBeenCalledTimes(2);

    // Fetch error returns null gracefully without throwing
    const failed = await getCachedOrExtractSaasProofCard({
      db: null,
      tenantId: 'ws_1',
      productUrl: 'https://example.com',
      extractOptions: {
        fetchImpl: vi.fn(async () => {
          throw new Error('network down');
        }) as never,
      },
    });
    expect(failed).toEqual({ card: null, cacheHit: false });
  });
});

describe('Wave B — Node 4: Hybrid 12s/48s A-Roll Extraction & Non-Blocking fal.ai Compose', () => {
  it('cuts a 60s ~135-word script down to <= 30 words (10-14s A-Roll, >= 75% HeyGen savings)', () => {
    const longScript = [
      'Stop paying ninety-nine dollars per seat for slow legacy project tools that waste your team hours.',
      'Every single morning your engineers open twelve bloated tabs just to update one sprint ticket and wait five seconds per page load.',
      'Across a ten-person startup that friction quietly burns over fourteen hours every week in context switching and endless status meetings that nobody reads.',
      'Watch what happens when you switch to Linear: keyboard shortcuts respond in under fifty milliseconds, GitHub PRs auto-close issues, and quarterly roadmaps sync live in real time.',
      'Engineering and product teams ship twice as fast in the first thirty days with zero manual status updates, zero stale tickets, and zero spreadsheet exports across departments.',
      'Grab the fourteen-day free trial via the toolkit link in my bio and use code MINH20 today.',
    ].join(' ');

    const extracted = extractHybridARollScript(longScript);
    expect(extracted.originalWordCount).toBeGreaterThan(100);
    expect(extracted.aRollWordCount).toBeLessThanOrEqual(HYBRID_AROLL_MAX_WORDS);
    expect(extracted.estimatedARollDurationSec).toBeGreaterThanOrEqual(8);
    expect(extracted.estimatedARollDurationSec).toBeLessThanOrEqual(14);
    expect(extracted.creditSavingsRatio).toBeGreaterThanOrEqual(0.75);
    expect(extracted.hookSegment).toContain('Stop paying');
    expect(extracted.ctaSegment).toContain('Grab the fourteen-day');

    // Empty and short scripts behave deterministically
    expect(extractHybridARollScript('').aRollWordCount).toBe(0);
    const shortRes = extractHybridARollScript('Short hook and CTA.');
    expect(shortRes.aRollScript).toBe('Short hook and CTA.');
    expect(shortRes.creditSavingsRatio).toBe(0);
  });

  it('injects persona contrarianThesis, proofCardSteps, and hybrid B-Roll visual prompt in synthesizeNicheScript', () => {
    const planRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear',
      productUrl: 'https://linear.app',
      jurisdiction: 'US',
      affiliateCode: 'aff_linear_1',
      locale: 'en',
    });
    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;

    const script = synthesizeNicheScript(planRes.value, 'en', {
      persona: {
        displayName: 'Minh DevTools',
        contrarianThesis: 'Stop paying $99/seat for slow legacy Jira boards.',
      },
      hybridFormat: true,
      proofCardSteps: ['Press C to create an issue in 50ms.'],
    });
    expect(script.scenes[0]?.narrationText).toBe('Stop paying $99/seat for slow legacy Jira boards.');
    expect(script.scenes.some((s) => s.visualPrompt.includes('SaaS UI screen capture B-roll'))).toBe(true);
    expect(script.fullNarration).toContain('Press C to create an issue in 50ms.');
  });

  it('degrades gracefully in submitFalComposeJob when falApiKey or R2_PUBLIC_BASE_URL is absent', async () => {
    const noKey = await submitFalComposeJob(
      { jobId: 'j1', tenantId: 'ws_1', visualR2Key: 'ws_1/j1/raw.mp4' },
      null,
    );
    expect(noKey).toEqual({ kind: 'degraded', reason: 'FAL_API_KEY_MISSING' });

    const prevBase = process.env.R2_PUBLIC_BASE_URL;
    const prevHost = process.env.R2_PUBLIC_HOSTNAME;
    delete process.env.R2_PUBLIC_BASE_URL;
    delete process.env.R2_PUBLIC_HOSTNAME;
    try {
      const noBase = await submitFalComposeJob(
        { jobId: 'j1', tenantId: 'ws_1', visualR2Key: 'ws_1/j1/raw.mp4' },
        'fal_dummy_key_123456',
      );
      expect(noBase).toEqual({ kind: 'degraded', reason: 'R2_PUBLIC_BASE_URL_MISSING' });
    } finally {
      if (prevBase !== undefined) process.env.R2_PUBLIC_BASE_URL = prevBase;
      if (prevHost !== undefined) process.env.R2_PUBLIC_HOSTNAME = prevHost;
    }

    // Non-blocking submit (queued + immediate completed + HTTP error) and poll (IN_PROGRESS + COMPLETED + FAILED + HTTP error)
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/req_1/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/req_1',
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ video_url: 'https://cdn.fal.ai/out.mp4' }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response('bad gateway', { status: 502 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'IN_PROGRESS' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'COMPLETED' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ output: { video_url: 'https://cdn.fal.ai/final.mp4' } }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'FAILED', error: 'ffmpeg crashed' }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response('err', { status: 500 }));

    const queued = await submitFalComposeJob(
      { jobId: 'j1', tenantId: 'ws_1', visualR2Key: 'https://cdn.example.com/raw.mp4' },
      'fal_dummy_key_123456',
    );
    expect(queued.kind).toBe('queued');

    const immediate = await submitFalComposeJob(
      { jobId: 'j1', tenantId: 'ws_1', visualR2Key: 'https://cdn.example.com/raw.mp4' },
      'fal_dummy_key_123456',
    );
    expect(immediate).toEqual({ kind: 'completed', outputVideoUrl: 'https://cdn.fal.ai/out.mp4' });

    const httpFail = await submitFalComposeJob(
      { jobId: 'j1', tenantId: 'ws_1', visualR2Key: 'https://cdn.example.com/raw.mp4' },
      'fal_dummy_key_123456',
    );
    expect(httpFail).toEqual({ kind: 'degraded', reason: 'FAL_SUBMIT_HTTP_502' });

    const statusUrl = 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/req_1/status';
    const responseUrl = 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/req_1';
    expect((await pollFalComposeStatusOnce(statusUrl, responseUrl, 'fal_dummy_key_123456')).status).toBe(
      'IN_PROGRESS',
    );
    expect(await pollFalComposeStatusOnce(statusUrl, responseUrl, 'fal_dummy_key_123456')).toEqual({
      status: 'COMPLETED',
      outputVideoUrl: 'https://cdn.fal.ai/final.mp4',
    });
    expect(await pollFalComposeStatusOnce(statusUrl, responseUrl, 'fal_dummy_key_123456')).toEqual({
      status: 'FAILED',
      error: 'ffmpeg crashed',
    });
    expect((await pollFalComposeStatusOnce(statusUrl, responseUrl, 'fal_dummy_key_123456')).status).toBe(
      'FAILED',
    );
    expect(fetchSpy).toHaveBeenCalledTimes(8);
  });
});
