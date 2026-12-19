/**
 * Regression & coverage suite for Issue #435 — canonical domain fallback migration
 * across server routes, email templates, Telegram handlers, and backend helpers.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  getDefaultPublicOrigin,
  PRODUCTION_TECHNICAL_HOSTNAME,
  PRODUCTION_TECHNICAL_ORIGIN,
} from '@/seed/domain';

// Mocks for lightweight route/handler coverage
const {
  mockSendMessage,
  mockSendMessageWithKeyboard,
  mockSendTelegramMessage,
  mockGetCurrentUserFromHeaders,
  mockCreateServerClient,
  mockRequireAdmin,
  mockGetD1,
  mockSendWelcomeEmail,
  mockCreateMagicLinkToken,
  mockSynthesizeEdgeTts,
  mockSynthesize,
  mockInngestSend,
  mockClearContext,
  mockCreateCustomerUser,
  mockUpsertUserTier,
  mockPreInstallSops,
  mockCreateHandoverRecord,
  mockGuardHandover,
} = vi.hoisted(() => ({
  mockSendMessage: vi.fn().mockResolvedValue(undefined),
  mockSendMessageWithKeyboard: vi.fn().mockResolvedValue(undefined),
  mockSendTelegramMessage: vi.fn().mockResolvedValue(undefined),
  mockGetCurrentUserFromHeaders: vi.fn(),
  mockCreateServerClient: vi.fn(),
  mockRequireAdmin: vi.fn(),
  mockGetD1: vi.fn(),
  mockSendWelcomeEmail: vi.fn().mockResolvedValue({ success: true }),
  mockCreateMagicLinkToken: vi.fn().mockResolvedValue('tok_magic_123'),
  mockSynthesizeEdgeTts: vi.fn().mockResolvedValue({ voice: 'en-US-AriaNeural', audioBuffer: new ArrayBuffer(8) }),
  mockSynthesize: vi.fn().mockResolvedValue({ r2Key: 'audio/test.mp3', durationSec: 12, costUsd: 0.01 }),
  mockInngestSend: vi.fn().mockResolvedValue({ ids: ['evt_1'] }),
  mockClearContext: vi.fn().mockResolvedValue(undefined),
  mockCreateCustomerUser: vi.fn().mockResolvedValue('usr_new_1'),
  mockUpsertUserTier: vi.fn().mockResolvedValue(undefined),
  mockPreInstallSops: vi.fn().mockResolvedValue(['sop_1']),
  mockCreateHandoverRecord: vi.fn().mockResolvedValue('ho_1'),
  mockGuardHandover: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/tree/telegram/handlers/utils', () => ({
  sendMessage: mockSendMessage,
  sendMessageWithKeyboard: mockSendMessageWithKeyboard,
}));
vi.mock('@/seed/utils/telegram-bot-api', () => ({
  sendTelegramMessage: mockSendTelegramMessage,
  sendTelegramMessageWithKeyboard: mockSendMessageWithKeyboard,
}));
vi.mock('@/tree/telegram/telegram-client', () => ({
  sendTelegramMessage: mockSendTelegramMessage,
}));
vi.mock('@/tree/telegram/telegram-fsm-state-manager', () => ({
  TelegramFSM: {
    setContext: vi.fn(),
    clearContext: mockClearContext,
    getContext: vi.fn(),
  },
  BotState: { DISCOVERING_TRENDS: 'DISCOVERING_TRENDS', IDLE: 'IDLE' },
}));
vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn().mockResolvedValue(null),
  getCurrentUserFromHeaders: mockGetCurrentUserFromHeaders,
}));
vi.mock('@/seed/auth/require-admin', () => ({
  requireAdmin: mockRequireAdmin,
  requireAdminWithRecentAuth: mockRequireAdmin,
}));
vi.mock('@/seed/db/client', () => ({
  createServerClient: mockCreateServerClient,
  tryCreateServerClient: mockCreateServerClient,
  getD1: mockGetD1,
}));
vi.mock('@/app/api/admin/handover/handover-edition-guard', () => ({
  guardHandoverCommercialFeature: mockGuardHandover,
}));
vi.mock('@/tree/handover/handover-account-setup', () => ({
  createCustomerUser: mockCreateCustomerUser,
  upsertUserTier: mockUpsertUserTier,
  preInstallSops: mockPreInstallSops,
  createHandoverRecord: mockCreateHandoverRecord,
}));
vi.mock('@/tree/handover/handover-magic-link', () => ({
  createMagicLinkToken: mockCreateMagicLinkToken,
}));
vi.mock('@/tree/handover/handover-email-service', () => ({
  sendWelcomeEmail: mockSendWelcomeEmail,
}));
vi.mock('@/forest/edge-tts/edge-tts-client', () => ({
  synthesizeEdgeTts: mockSynthesizeEdgeTts,
  resolveEdgeVoice: vi.fn().mockReturnValue('en-US-AriaNeural'),
}));
vi.mock('@/land/video/generation/tts-client', () => ({
  synthesize: mockSynthesize,
}));
vi.mock('@/forest/inngest/functions/video-tts-helpers', () => ({
  emitProgress: vi.fn().mockResolvedValue(undefined),
  fetchVideoJobForTransition: vi.fn().mockResolvedValue({ status: 'scripting' }),
  markVideoJobTtsPending: vi.fn().mockResolvedValue(undefined),
  fetchVideoJobForSynthesis: vi.fn().mockResolvedValue({ audio_r2_key: null, script_text: 'Hello', prompt: 'Hello' }),
  saveVideoJobAudioKey: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/land/video/templates/cost-ledger', () => ({
  recordCost: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: mockInngestSend,
    createFunction: (_cfg: unknown, _evt: unknown, fn: unknown) => ({ fn }),
  },
}));

import { GET as getQuickstart } from '@/app/api/sdk/quickstart/route';
import { GET as getCarouselSvg } from '@/app/api/media/carousel-svg/route';
import { POST as postConnectOnboard } from '@/app/api/connect/onboard/route';
import { POST as postReferralGenerate } from '@/app/api/referral/generate/route';
import { POST as postHandoverCreate } from '@/app/api/admin/handover/create/route';
import { POST as postResendWelcome } from '@/app/api/admin/handover/[id]/resend-welcome/route';
import { magicLinkEmail } from '@/tree/email/email-templates';
import { BASE_URL } from '@/tree/email/templates/shared-layout';
import { normalizeAffiliateJoinUrl } from '@/tree/email/templates/affiliate-invitation-helpers';
import { mapRowToOffer } from '@/tree/affiliates/ledger/offer-mappers';
import { matchFaq } from '@/tree/telegram/handlers/faq-handler';
import { handleCallbackQuery } from '@/tree/telegram/handlers/callback-query-handler';
import { handleMissions } from '@/tree/telegram/handlers/missions-handler';
import { insertCampaignWithOffer } from '@/tree/telegram/telegram-bot-campaign-fsm-confirm';
import { buildTelegramMessage as buildTreeDigestMsg } from '@/tree/signals/digest/telegram-poster';
import { buildTelegramMessage as buildForestDigestMsg } from '@/forest/telemetry/digest/telegram-poster';
import { synthesizeLocaleAudioTracks } from '@/forest/inngest/functions/dubbing/dubbing-track-steps';
import { videoTTS } from '@/forest/inngest/functions/video-tts';
import { NOT_PAIRED_MSG } from '@/land/openclaw-telegram/handlers/info-handler-formatters';
import { buildSopReferralUrl } from '@/land/sop-marketplace/sop-affiliate-links';
import { loadAffiliateOfferStep } from '@/land/video/generation/orchestrator/render-queue-dispatcher-helpers';
import { buildTrackingUrl } from '@/components/stitch/screens/affiliates/drawer/types';

const LEGACY_HOSTS = [
  'agencyos-openclaw.workers.dev',
  'sophia-ai-factory.pages.dev',
];

function assertNoLegacyHost(text: string): void {
  for (const host of LEGACY_HOSTS) {
    expect(text).not.toContain(host);
  }
}

describe('Issue #435 — Canonical Origin Fallback Migration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/sdk/quickstart emits canonical origin without legacy hosts', async () => {
    const req = new NextRequest('https://sophia-ai-factory.minhlong-rice.workers.dev/api/sdk/quickstart?surface=all');
    const res = await getQuickstart(req);
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain(getDefaultPublicOrigin());
    assertNoLegacyHost(body);
  });

  it('GET /api/media/carousel-svg defaults footerUrl to PRODUCTION_TECHNICAL_HOSTNAME', async () => {
    const req = new NextRequest('https://sophia-ai-factory.minhlong-rice.workers.dev/api/media/carousel-svg?title=Demo');
    const res = await getCarouselSvg(req);
    expect(res.status).toBe(200);
    const svg = await res.text();
    expect(svg).toContain(`${PRODUCTION_TECHNICAL_HOSTNAME}/api/r/demo`);
    assertNoLegacyHost(svg);

    const customReq = new NextRequest('https://sophia-ai-factory.minhlong-rice.workers.dev/api/media/carousel-svg?url=custom.example/r/1');
    const customRes = await getCarouselSvg(customReq);
    expect(await customRes.text()).toContain('custom.example/r/1');
  });

  it('POST /api/connect/onboard rejects unauthenticated requests cleanly', async () => {
    const req = new NextRequest('https://sophia-ai-factory.minhlong-rice.workers.dev/api/connect/onboard', { method: 'POST' });
    const res = await postConnectOnboard(req);
    expect(res.status).toBe(401);
  });

  it('POST /api/referral/generate uses getDefaultPublicOrigin for existing and new codes', async () => {
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'usr_ref_1' });

    // Existing code path
    mockCreateServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({ data: { code: 'EXIST123', uses: 2, reward_amount: 100 } }),
          }),
        }),
      }),
    });
    const resExisting = await postReferralGenerate(new Request('https://example.com/api/referral/generate', { method: 'POST' }));
    const jsonExisting = await resExisting.json() as { shareUrl: string };
    expect(jsonExisting.shareUrl).toBe(`${getDefaultPublicOrigin()}/signup?ref=EXIST123`);
    assertNoLegacyHost(jsonExisting.shareUrl);

    // New code path
    mockCreateServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({ data: null }),
          }),
        }),
        insert: () => ({
          select: () => ({
            single: async () => ({ data: { code: 'NEW12345', uses: 0, reward_amount: 500 }, error: null }),
          }),
        }),
      }),
    });
    const resNew = await postReferralGenerate(new Request('https://example.com/api/referral/generate', { method: 'POST' }));
    const jsonNew = await resNew.json() as { shareUrl: string; code: string };
    expect(jsonNew.shareUrl).toBe(`${getDefaultPublicOrigin()}/signup?ref=${jsonNew.code}`);
    assertNoLegacyHost(jsonNew.shareUrl);
  });

  it('POST /api/admin/handover/create and resend-welcome use getDefaultPublicOrigin', async () => {
    mockRequireAdmin.mockResolvedValue({ user: { id: 'admin_1' } });
    const mockDb = {
      prepare: (sql: string) => ({
        bind: () => ({
          first: async () => {
            if (sql.includes('WHERE email =')) return null;
            return {
              id: 'ho_1',
              customer_user_id: 'usr_1',
              agency_name: 'Acme',
              agency_type: 'other',
              tier: 'BASIC',
              starter_sops: '["sop_1"]',
              created_at: 1700000000,
              email: 'owner@acme.test',
              name: 'Owner',
            };
          },
          run: async () => ({ meta: { changes: 1 } }),
        }),
      }),
    };
    mockGetD1.mockResolvedValue(mockDb);

    const createReq = new NextRequest('https://example.com/api/admin/handover/create', {
      method: 'POST',
      body: JSON.stringify({
        ownerEmail: 'owner@acme.test',
        ownerFullName: 'Owner',
        agencyName: 'Acme',
        agencyType: 'other',
        tier: 'BASIC',
        locale: 'vi',
        selectedSops: ['sop_1'],
      }),
    });
    const createRes = await postHandoverCreate(createReq);
    expect(createRes.status).toBe(200);
    expect(mockSendWelcomeEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        magicLinkUrl: `${getDefaultPublicOrigin()}/vi/welcome/tok_magic_123`,
      }),
    );

    const resendReq = new NextRequest('https://example.com/api/admin/handover/ho_1/resend-welcome', { method: 'POST' });
    const resendRes = await postResendWelcome(resendReq, { params: Promise.resolve({ id: 'ho_1' }) });
    expect(resendRes.status).toBe(200);
  });

  it('transactional email templates, affiliate invite helpers, and offer mappers use canonical origin', () => {
    const html = magicLinkEmail('tok_123');
    expect(html).toContain(`${getDefaultPublicOrigin()}/api/auth/callback?token=tok_123`);
    assertNoLegacyHost(html);
    assertNoLegacyHost(BASE_URL);

    expect(normalizeAffiliateJoinUrl('/ref/abc')).toBe(`${getDefaultPublicOrigin()}/ref/abc`);
    expect(normalizeAffiliateJoinUrl('ref/xyz')).toBe(`${getDefaultPublicOrigin()}/ref/xyz`);
    expect(normalizeAffiliateJoinUrl('http://partner.example/go')).toBe('https://partner.example/go');
    expect(normalizeAffiliateJoinUrl('https://partner.example/go')).toBe('https://partner.example/go');

    const mappedFallback = mapRowToOffer({ id: 'o1', status: 'active' } as Parameters<typeof mapRowToOffer>[0]);
    expect(mappedFallback.destinationUrl).toBe(getDefaultPublicOrigin());
    const mappedDirect = mapRowToOffer({ id: 'o2', status: 'active', destination_url: 'https://dest.example' } as Parameters<typeof mapRowToOffer>[0]);
    expect(mappedDirect.destinationUrl).toBe('https://dest.example');
  });

  it('Telegram FAQ, callback query, missions, campaign confirm, digest posters, and OpenClaw formatter use canonical host/origin', async () => {
    const faq = matchFaq('api key');
    expect(faq).toContain(`${PRODUCTION_TECHNICAL_HOSTNAME}/vi/guide/integrations`);
    assertNoLegacyHost(faq ?? '');

    await handleCallbackQuery('chat_1', 'subscribe:BASIC');
    expect(mockSendMessageWithKeyboard).toHaveBeenCalledTimes(1);

    mockCreateServerClient.mockReturnValue({
      from: (table: string) => {
        if (table === 'user_profiles') {
          return {
            select: () => ({
              eq: () => ({
                single: async () => ({ data: { user_id: 'usr_1' }, error: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: async () => ({
                  data: [{ id: 'mission_12345678', command: '/run', status: 'succeeded', credits_used: 5 }],
                  error: null,
                }),
              }),
            }),
          }),
          insert: async () => ({ error: null }),
        };
      },
    });
    await handleMissions('chat_1');
    expect(mockSendMessage).toHaveBeenCalledWith(
      'chat_1',
      expect.stringContaining(`${getDefaultPublicOrigin()}/dashboard/missions`),
    );

    await insertCampaignWithOffer(
      'chat_1',
      { campaignTopic: 'AI Tools', campaignAudience: 'CEOs' } as Parameters<typeof insertCampaignWithOffer>[1],
      { user_id: 'usr_1', subscription_tier: 'BASIC' },
      { id: 'prog_1', name: 'ToolX', link: 'https://toolx.example', commission: '30%' } as Parameters<typeof insertCampaignWithOffer>[3],
    );
    expect(mockSendTelegramMessage).toHaveBeenCalledWith(
      'chat_1',
      expect.stringContaining(`${getDefaultPublicOrigin()}/r/`),
    );

    const treeMsg = buildTreeDigestMsg({ tldr: 'Weekly summary', weekLabel: 'W50' });
    expect(treeMsg).toContain(`_${PRODUCTION_TECHNICAL_HOSTNAME}_`);
    const forestMsg = buildForestDigestMsg({ tldr: 'Telemetry summary', weekLabel: 'W50' });
    expect(forestMsg).toContain(`_${PRODUCTION_TECHNICAL_HOSTNAME}_`);
    expect(NOT_PAIRED_MSG).toContain(`${getDefaultPublicOrigin()}/dashboard/settings`);
  });

  it('SOP referral URL, render queue helper, dubbing tracks, and videoTTS use canonical domain primitives', async () => {
    expect(buildSopReferralUrl('SOP123')).toBe(`${getDefaultPublicOrigin()}/ref/SOP123`);

    mockCreateServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: {
                short_code: 'abc99',
                offer_id: 'o1',
                offer_name: 'Offer',
                affiliate_link: 'https://aff.example',
                network: 'clickbank',
                category: 'saas',
              },
            }),
          }),
        }),
      }),
    });
    const offerRes = await loadAffiliateOfferStep(
      { run: async (_id: string, fn: () => Promise<unknown>) => fn() } as Parameters<typeof loadAffiliateOfferStep>[0],
      'camp_1',
    );
    expect(offerRes?.shortUrl).toBe(`${getDefaultPublicOrigin()}/r/abc99`);

    const tracks = await synthesizeLocaleAudioTracks({
      input: { jobId: 'j1', videoId: 'v1', tenantId: 't1', targetLocales: ['en'] } as Parameters<typeof synthesizeLocaleAudioTracks>[0]['input'],
      transcript: [{ word: 'hello', startMs: 0, endMs: 1000 }] as unknown as Parameters<typeof synthesizeLocaleAudioTracks>[0]['transcript'],
      translations: { en: 'hello' },
      durationSec: 1,
    });
    expect(tracks.en).toBe(`https://storage.${PRODUCTION_TECHNICAL_HOSTNAME}/tenants/t1/videos/v1/dubbing/j1/en.mp3`);

    const handler = (videoTTS as unknown as { fn: (args: unknown) => Promise<unknown> }).fn;
    await handler({
      event: { data: { jobId: 'j1', tenantId: 't1', userId: 'u1' } },
      step: {
        run: async (_id: string, fn: () => Promise<unknown>) => fn(),
        sendEvent: vi.fn().mockResolvedValue(undefined),
      },
    });
    expect(mockSynthesize).toHaveBeenCalledWith(expect.objectContaining({ baseUrl: getDefaultPublicOrigin() }));
  });

  it('client affiliate drawer buildTrackingUrl uses deterministic PRODUCTION_TECHNICAL_ORIGIN fallback', () => {
    const fallbackUrl = buildTrackingUrl(undefined, 'offer_1', 'sub_a');
    expect(fallbackUrl).toBe(`${PRODUCTION_TECHNICAL_ORIGIN}/r/offer_1?sub_id=sub_a`);
    assertNoLegacyHost(fallbackUrl);

    const directUrl = buildTrackingUrl('https://merchant.example/p', 'offer_1', 'sub_a');
    expect(directUrl).toBe('https://merchant.example/p?via=sophia&sub_id=sub_a');
  });
});
