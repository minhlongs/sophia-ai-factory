import { describe, expect, it, vi } from 'vitest';

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(),
}));

import {
  syncClickToPersonaHookVaultBestEffort,
  syncConversionToPersonaHookVaultBestEffort,
} from '../hook-vault-attribution-sync';
import { recordConversionIdempotent } from '../click-ops';
import {
  extractCouponFromDestinationUrl,
  resolveCouponMicroBridgeDecision,
} from '../coupon-bridge-detector';

interface CapturedStatement {
  readonly sql: string;
  readonly bindings: readonly unknown[];
  readonly method: 'first' | 'run';
}

function createCapturingD1(options: {
  linkRow?: { tenant_id?: string | null; campaign_id?: string | null } | null;
  insertChanges?: number;
  throwOnVaultUpdate?: boolean;
}) {
  const statements: CapturedStatement[] = [];
  const db = {
    prepare(sql: string) {
      return {
        bind(...bindings: unknown[]) {
          return {
            async first<T>() {
              statements.push({ sql, bindings, method: 'first' });
              if (sql.includes('FROM tracking_links')) {
                return (options.linkRow ?? null) as T;
              }
              return null as T;
            },
            async run() {
              statements.push({ sql, bindings, method: 'run' });
              if (options.throwOnVaultUpdate && sql.includes('persona_hook_vault')) {
                throw new Error('D1_ERROR: no such table: persona_hook_vault');
              }
              if (sql.includes('INSERT INTO tracking_conversions')) {
                return { meta: { changes: options.insertChanges ?? 1 } };
              }
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };
  return { db: db as unknown as D1Database, statements };
}

describe('hook-vault-attribution-sync', () => {
  it('increments persona_hook_vault clicks directly when sourceCampaignId is provided', async () => {
    const { db, statements } = createCapturingD1({});

    await syncClickToPersonaHookVaultBestEffort(db, {
      tenantId: 'ws_1',
      linkId: 'Ab12Cd34',
      sourceCampaignId: 'camp_direct',
      nowIso: '2026-12-23T10:00:00.000Z',
    });

    expect(statements).toHaveLength(1);
    expect(statements[0]?.sql).toContain('UPDATE persona_hook_vault');
    expect(statements[0]?.sql).toContain('clicks = COALESCE(clicks, 0) + 1');
    expect(statements[0]?.bindings).toEqual([
      '2026-12-23T10:00:00.000Z',
      'ws_1',
      'camp_direct',
    ]);
  });

  it('resolves campaign_id from tracking_links when sourceCampaignId is null', async () => {
    const { db, statements } = createCapturingD1({
      linkRow: { campaign_id: 'camp_from_link' },
    });

    await syncClickToPersonaHookVaultBestEffort(db, {
      tenantId: 'ws_2',
      linkId: 'Ab12Cd34',
      sourceCampaignId: null,
      nowIso: '2026-12-23T10:05:00.000Z',
    });

    expect(statements).toHaveLength(2);
    expect(statements[0]?.sql).toContain('SELECT campaign_id FROM tracking_links');
    expect(statements[0]?.bindings).toEqual(['Ab12Cd34', 'ws_2']);
    expect(statements[1]?.sql).toContain('UPDATE persona_hook_vault');
    expect(statements[1]?.bindings).toEqual([
      '2026-12-23T10:05:00.000Z',
      'ws_2',
      'camp_from_link',
    ]);
  });

  it('skips click sync when tenantId is blank or tracking_links has no campaign_id', async () => {
    const { db, statements } = createCapturingD1({ linkRow: { campaign_id: null } });

    await syncClickToPersonaHookVaultBestEffort(db, {
      tenantId: '   ',
      linkId: 'Ab12Cd34',
      sourceCampaignId: 'camp_1',
      nowIso: '2026-12-23T10:05:00.000Z',
    });
    expect(statements).toHaveLength(0);

    await syncClickToPersonaHookVaultBestEffort(db, {
      tenantId: 'ws_2',
      linkId: 'Ab12Cd34',
      sourceCampaignId: null,
      nowIso: '2026-12-23T10:05:00.000Z',
    });
    expect(statements).toHaveLength(1);
    expect(statements[0]?.sql).toContain('SELECT campaign_id FROM tracking_links');
  });

  it('fails open when db lacks prepare() or throws on persona_hook_vault update', async () => {
    const mockFromOnly = { from: vi.fn() };
    await expect(
      syncClickToPersonaHookVaultBestEffort(mockFromOnly, {
        tenantId: 'ws_1',
        linkId: 'Ab12Cd34',
        sourceCampaignId: 'camp_1',
        nowIso: '2026-12-23T10:00:00.000Z',
      }),
    ).resolves.toBeUndefined();
    expect(mockFromOnly.from).not.toHaveBeenCalled();

    const { db } = createCapturingD1({
      linkRow: { tenant_id: 'ws_1', campaign_id: 'camp_1' },
      throwOnVaultUpdate: true,
    });
    await expect(
      syncClickToPersonaHookVaultBestEffort(db, {
        tenantId: 'ws_1',
        linkId: 'Ab12Cd34',
        sourceCampaignId: 'camp_1',
        nowIso: '2026-12-23T10:00:00.000Z',
      }),
    ).resolves.toBeUndefined();

    await expect(
      syncConversionToPersonaHookVaultBestEffort(mockFromOnly, {
        linkId: 'Ab12Cd34',
        amountUsd: 29.5,
        nowIso: '2026-12-23T10:00:00.000Z',
      }),
    ).resolves.toBeUndefined();

    await expect(
      syncConversionToPersonaHookVaultBestEffort(db, {
        linkId: 'Ab12Cd34',
        amountUsd: 29.5,
        nowIso: '2026-12-23T10:00:00.000Z',
      }),
    ).resolves.toBeUndefined();
  });

  it('recordConversionIdempotent syncs conversions & revenue_cents on new row and skips on duplicate', async () => {
    const fresh = createCapturingD1({
      linkRow: { tenant_id: 'ws_1', campaign_id: 'camp_rev_1' },
      insertChanges: 1,
    });

    const first = await recordConversionIdempotent(fresh.db, 'Ab12Cd34', 'firstpromoter', {
      externalConversionId: 'rcpt_001',
      amountUsd: 49.95,
    });
    expect(first.duplicate).toBe(false);
    expect(first.conversionId).toBeTruthy();

    const vaultUpdate = fresh.statements.find((s) => s.sql.includes('UPDATE persona_hook_vault'));
    expect(vaultUpdate).toBeDefined();
    expect(vaultUpdate?.bindings[0]).toBe(4995);
    expect(vaultUpdate?.bindings[2]).toBe('ws_1');
    expect(vaultUpdate?.bindings[3]).toBe('camp_rev_1');

    // Duplicate replay must skip persona_hook_vault increment
    const replay = createCapturingD1({
      linkRow: { tenant_id: 'ws_1', campaign_id: 'camp_rev_1' },
      insertChanges: 0,
    });
    const dup = await recordConversionIdempotent(replay.db, 'Ab12Cd34', 'firstpromoter', {
      externalConversionId: 'rcpt_001',
      amountUsd: 49.95,
    });
    expect(dup).toEqual({ conversionId: null, duplicate: true });
    expect(
      replay.statements.some((s) => s.sql.includes('UPDATE persona_hook_vault')),
    ).toBe(false);
  });

  it('clamps invalid or negative amountUsd to 0 revenue_cents while recording conversion', async () => {
    const { db, statements } = createCapturingD1({
      linkRow: { tenant_id: 'ws_1', campaign_id: 'camp_zero' },
    });

    await syncConversionToPersonaHookVaultBestEffort(db, {
      linkId: 'Ab12Cd34',
      amountUsd: -15,
      nowIso: '2026-12-23T10:10:00.000Z',
    });

    const vaultUpdate = statements.find((s) => s.sql.includes('UPDATE persona_hook_vault'));
    expect(vaultUpdate?.bindings).toEqual([
      0,
      '2026-12-23T10:10:00.000Z',
      'ws_1',
      'camp_zero',
    ]);
  });
});

describe('coupon-bridge-detector', () => {
  it('extracts valid coupon params case-insensitively and rejects malformed or XSS values', () => {
    expect(extractCouponFromDestinationUrl('https://partner.io/go?coupon=VOICE22')).toBe('VOICE22');
    expect(extractCouponFromDestinationUrl('https://partner.io/go?PROMO=SOPHIA_30')).toBe('SOPHIA_30');
    expect(extractCouponFromDestinationUrl('https://partner.io/go?vanity_coupon=SAVE-20')).toBe('SAVE-20');
    expect(extractCouponFromDestinationUrl('https://partner.io/go?code=AB12&discount=IGNORED')).toBe('AB12');
    expect(extractCouponFromDestinationUrl('https://partner.io/go?discount=VIP50')).toBe('VIP50');

    // Malformed / XSS / non-HTTP(S) rejected
    expect(extractCouponFromDestinationUrl('https://partner.io/go?coupon=<script>alert(1)</script>')).toBeNull();
    expect(extractCouponFromDestinationUrl('https://partner.io/go?coupon="><img/src=x>')).toBeNull();
    expect(extractCouponFromDestinationUrl('https://partner.io/go?coupon=A')).toBeNull();
    expect(extractCouponFromDestinationUrl(`https://partner.io/go?coupon=${'A'.repeat(33)}`)).toBeNull();
    expect(extractCouponFromDestinationUrl('javascript:alert(1)?coupon=VOICE22')).toBeNull();
    expect(extractCouponFromDestinationUrl('not-a-url')).toBeNull();
    expect(extractCouponFromDestinationUrl('https://partner.io/go?ref=alex')).toBeNull();
  });

  it('activates micro-bridge for mobile social in-app WebViews and explicit ?bridge=1', () => {
    const dest = 'https://elevenlabs.io/?fpr=sophia&coupon=VOICE22';

    const socialAgents = [
      'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 BytedanceWebview/d8a21c6',
      'Mozilla/5.0 (Linux; Android 14) TikTok 33.1.0',
      'Mozilla/5.0 (iPhone) Instagram 312.0.0.22.114',
      'Mozilla/5.0 (iPhone) [FBAN/FBIOS;FBAV/445.0.0]',
      'Mozilla/5.0 (Linux) MicroMessenger/8.0.47',
      'Mozilla/5.0 (iPhone) Line/14.1.0',
    ];

    for (const ua of socialAgents) {
      const req = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34', {
        headers: { 'user-agent': ua, 'accept-language': 'vi-VN,vi;q=0.9' },
      });
      expect(resolveCouponMicroBridgeDecision(req, dest)).toEqual({
        shouldRenderBridge: true,
        coupon: 'VOICE22',
        locale: 'vi',
      });
    }

    const explicitBridge = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34?bridge=1', {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/126.0', 'accept-language': 'en-US,en;q=0.9' },
    });
    expect(resolveCouponMicroBridgeDecision(explicitBridge, dest)).toEqual({
      shouldRenderBridge: true,
      coupon: 'VOICE22',
      locale: 'en',
    });
  });

  it('keeps 302 redirect for ?direct=1, ?bridge=0, crawlers, desktop browsers, and non-coupon links', () => {
    const dest = 'https://elevenlabs.io/?fpr=sophia&coupon=VOICE22';

    const directReq = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34?direct=1', {
      headers: { 'user-agent': 'Mozilla/5.0 TikTok 33.1.0' },
    });
    expect(resolveCouponMicroBridgeDecision(directReq, dest)).toEqual({
      shouldRenderBridge: false,
      coupon: null,
    });

    const bridgeOffReq = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34?bridge=0', {
      headers: { 'user-agent': 'Mozilla/5.0 Instagram 312.0' },
    });
    expect(resolveCouponMicroBridgeDecision(bridgeOffReq, dest)).toEqual({
      shouldRenderBridge: false,
      coupon: null,
    });

    const botReq = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34?bridge=1', {
      headers: { 'user-agent': 'TelegramBot (like TwitterBot)' },
    });
    expect(resolveCouponMicroBridgeDecision(botReq, dest)).toEqual({
      shouldRenderBridge: false,
      coupon: null,
    });

    const desktopReq = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34', {
      headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Chrome/126.0' },
    });
    expect(resolveCouponMicroBridgeDecision(desktopReq, dest)).toEqual({
      shouldRenderBridge: false,
      coupon: null,
    });

    const noCouponReq = new Request('https://aff.mekongmind.com/api/track/Ab12Cd34?bridge=1', {
      headers: { 'user-agent': 'Mozilla/5.0 TikTok 33.1.0' },
    });
    expect(
      resolveCouponMicroBridgeDecision(noCouponReq, 'https://elevenlabs.io/?fpr=sophia'),
    ).toEqual({
      shouldRenderBridge: false,
      coupon: null,
    });
  });
});
