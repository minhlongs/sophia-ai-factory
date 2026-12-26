import { describe, expect, it } from 'vitest';
import {
  RUNBOOK_CATALOG,
  SOP_06_TROUBLESHOOTING,
  listRunbooks,
  getRunbookBySlug,
  exportRunbookMarkdown,
  exportRunbookHtml,
  exportAllRunbooksMarkdown,
} from '../index';
import { SOP_03_BYOK_ROTATION } from '../sop-03-byok-key-rotation';

const EXPECTED_SLUGS = [
  'quickstart',
  'onboarding',
  'byok',
  'billing',
  'operations',
  'troubleshooting',
  'security',
  'disaster-recovery',
  'ownership',
  'customer-exit',
] as const;

const REQUIRED_S2S_ENDPOINTS = [
  '/api/postback/rewardful',
  '/api/postback/dub',
  '/api/postback/firstpromoter',
  '/api/postback/tolt',
  '/api/postback/binance',
  '/api/postback/bybit',
] as const;

const REQUIRED_ERROR_CODES = [
  'ELEVENLABS_VOICE_NOT_FOUND',
  'HEYGEN_AVATAR_INVALID',
  'FAL_COMPOSE_ERROR',
  'VIETNAM_PROMOTIONAL_BAN',
  'JURISDICTION_UNASSESSED_OR_BLOCKED',
  'PROHIBITED_FINANCIAL_CLAIM',
  'PERSONA_NICHE_MISMATCH',
  'APPROVAL_HASH_DRIFT',
  'GEO_BLOCKED_VN',
  'YOUTUBE_OAUTH_EXPIRED',
  'S2S_SIGNATURE_MISMATCH',
  'PROVIDER_VIDEO_URL_EXPIRED',
  'BYOS_R2_ENDPOINT_OR_CORS_INVALID',
  'SOCIAL_RELAY_AUTH_OR_WEBHOOK_ERROR',
  'YOUTUBE_QUOTA_EXCEEDED',
  'FAL_SUBMIT_HTTP_403',
  'publish_skipped_no_channel',
  'ZAI_ROBOTS_DISALLOWED',
  'ZAI_PASSIVE_ANTIBOT_STOP',
  'ZAI_HARD_REJECT_COOKIE_SHORTER_THAN_TRIAL',
  'FAL_INSUFFICIENT_BALANCE',
  'TIKTOK_ZERO_200_VIEW_RESTRICTION',
  'CLIPPER_STT_OR_SSRF_REJECTED',
  'WEBVIEW_ATTRIBUTION_DROP',
  'DEAD_HOOK_AUTO_DEMOTED',
  'ZAI_SENTINEL_CRITICAL_TERMS_DRIFT',
  'ZAI_SENTINEL_SHAVING_OR_BROKEN_TRACKING',
  'MKT_UNVERIFIED_OR_HYPE_CLAIM_BLOCKED',
] as const;

describe('RUNBOOK_CATALOG (10 Bilingual 2026 Operational SOPs — Waves 9–11 Global Standard)', () => {
  it('contains all 10 SOPs with preserved slugs and 2026-12-23 verification date', () => {
    expect(RUNBOOK_CATALOG).toHaveLength(10);
    expect(RUNBOOK_CATALOG.map((sop) => sop.slug)).toEqual([...EXPECTED_SLUGS]);
    for (const sop of RUNBOOK_CATALOG) {
      expect(sop.lastVerified).toBe('2026-12-23');
      expect(sop.contentEn.length).toBeGreaterThan(200);
      expect(sop.contentVi.length).toBeGreaterThan(200);
    }
    expect(SOP_03_BYOK_ROTATION.lastVerified).toBe('2026-12-23');
  });

  it('contains zero stale RESEND_API_KEY, Edge-TTS, s3://sophia-videos, VietQR, retired domain, or personal emails', () => {
    for (const sop of [...RUNBOOK_CATALOG, SOP_03_BYOK_ROTATION]) {
      const combined = `${sop.summaryEn}\n${sop.summaryVi}\n${sop.contentEn}\n${sop.contentVi}`;
      expect(combined).not.toContain('RESEND_API_KEY');
      expect(combined).not.toContain('Edge-TTS');
      expect(combined).not.toContain('s3://sophia-videos');
      expect(combined).not.toContain('sophia.agencyos.network');
      expect(combined).not.toContain('VietQR');
      expect(combined).not.toContain('NAPAS 247');
      expect(combined).not.toContain('pilot_14d');
      expect(combined).not.toContain('gmail.com');
    }
  });

  it('documents Zero-COGS Pure-Data BYOK staging, BYOS R2 storage, and 10,000-quota YouTube OAuth in SOP 01 & SOP 03', () => {
    const sop01 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'quickstart');
    const sop03 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'byok');
    expect(sop01?.contentEn).toContain('v3.fal.media');
    expect(sop01?.contentVi).toContain('/dashboard/settings/storage');
    expect(sop03?.contentEn).toContain('/dashboard/settings/storage');
    expect(sop03?.contentEn).toContain('10,000');
    expect(sop03?.contentVi).toContain('10.000');
    expect(sop03?.contentEn).toContain('X-Sophia-Signature');
    expect(sop03?.contentVi).toContain('X-Sophia-Signature');
  });

  it('documents all 6 canonical Direct-Brand S2S postback endpoints in SOP 08 (EN & VI)', () => {
    const sop08 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'disaster-recovery');
    expect(sop08).toBeDefined();
    for (const endpoint of REQUIRED_S2S_ENDPOINTS) {
      expect(sop08?.contentEn).toContain(endpoint);
      expect(sop08?.contentVi).toContain(endpoint);
    }
  });

  it('documents all 25+ required self-serve creator, operator & Wave-9/10/11 troubleshooting codes in SOP 06 (EN & VI)', () => {
    for (const code of REQUIRED_ERROR_CODES) {
      expect(SOP_06_TROUBLESHOOTING.contentEn).toContain(code);
      expect(SOP_06_TROUBLESHOOTING.contentVi).toContain(code);
    }
  });

  it('documents /video-studio and Veo 3.1 De-AI workflow across SOP 01, SOP 03, SOP 05, and SOP 06 (EN & VI)', () => {
    const sop01 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'quickstart');
    const sop03 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'byok');
    const sop05 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'operations');
    for (const sop of [sop01, sop03, sop05, SOP_06_TROUBLESHOOTING]) {
      expect(sop?.contentEn).toContain('Veo 3.1');
      expect(sop?.contentVi).toContain('Veo 3.1');
      expect(sop?.contentEn).toContain('/video-studio');
      expect(sop?.contentVi).toContain('/video-studio');
    }
  });

  it('documents ZAi Deal Radar v2, Node-in-Node ROI, and MASTER Local Workstation CLI across SOPs (EN & VI)', () => {
    const sop01 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'quickstart');
    const sop03 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'byok');
    const sop05 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'operations');
    const sop09 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'ownership');

    expect(sop01?.contentEn).toContain('cdn.firstpromoter.com/fpr.js');
    expect(sop01?.contentVi).toContain('cdn.firstpromoter.com/fpr.js');
    expect(sop03?.contentEn).toContain('$0.12–$0.19');
    expect(sop03?.contentVi).toContain('$0.45–$0.68');
    expect(sop05?.contentEn).toContain('60/40');
    expect(sop05?.contentVi).toContain('PinnedCommentCopyCard');
    expect(sop09?.contentEn).toContain('127.0.0.1:4310');
    expect(sop09?.contentVi).toContain('zai:export-global-index');
  });

  it('documents 1-Key $10 FAL_KEY buying steps, Chinese KOL failover & Anti-Waste guidance across SOPs (EN & VI)', () => {
    const sop01 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'quickstart');
    const sop03 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'byok');
    const sop05 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'operations');

    for (const sop of [sop01, sop03]) {
      expect(sop?.contentEn).toContain('fal.ai/dashboard/billing');
      expect(sop?.contentVi).toContain('fal.ai/dashboard/billing');
      expect(sop?.contentEn).toContain('fal.ai/dashboard/keys');
      expect(sop?.contentVi).toContain('fal.ai/dashboard/keys');
      expect(sop?.contentEn).toContain('Auto-Topup');
      expect(sop?.contentVi).toContain('Auto-Topup');
      expect(sop?.contentEn).toContain('Kling AI Avatar v2');
      expect(sop?.contentVi).toContain('Kling AI Avatar v2');
      expect(sop?.contentEn).toContain('OmniHuman v2');
      expect(sop?.contentVi).toContain('OmniHuman v2');
      expect(sop?.contentEn).toContain('TopView.ai');
      expect(sop?.contentVi).toContain('TopView.ai');
    }
    expect(sop05?.contentEn).toContain('MiniMax Speech-02 Turbo');
    expect(sop05?.contentVi).toContain('MiniMax Speech-02 Turbo');
    expect(SOP_06_TROUBLESHOOTING.contentEn).toContain('OmniHuman v2');
    expect(SOP_06_TROUBLESHOOTING.contentVi).toContain('OmniHuman v2');
  });

  it('documents 100% of Wave-9, Wave-10 & Wave-11 capabilities in EN and VI', () => {
    const combinedEn = RUNBOOK_CATALOG.map((sop) => sop.contentEn).join('\n');
    const combinedVi = RUNBOOK_CATALOG.map((sop) => sop.contentVi).join('\n');

    const waveTokens = [
      'fal-ai/any-llm',
      'fal-ai/wizper',
      'language_boost',
      'Brand Logos',
      'D1 Dismiss',
      'Tier 0',
      '~$0.28',
      '~$0.65',
      'Split-Screen 60/40',
      '1080×1152',
      '1080×768',
      'y = 1152px',
      '1.65x',
      '1.85x',
      '3-Regime Hysteresis',
      '38%–55%',
      'vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar',
      'tracking_clicks.country',
      'Coupon-Lock Micro-Bridge',
      'persona_hook_vault',
      '>= 30 clicks, 0 conversions',
      'post_info.is_aigc: true',
      'containsSyntheticMedia: true',
      'share_to_feed: true',
      '<= 0.3s',
      '+32m/+64m',
      '>= 4h',
      'Hook-First FTC',
      'FEATURE_PAYOS="false"',
    ];

    for (const token of waveTokens) {
      expect(combinedEn, `Missing EN Wave token: ${token}`).toContain(token);
      expect(combinedVi, `Missing VI Wave token: ${token}`).toContain(token);
    }
  });

  it('documents ZAi Sentinel 24/7 sweep & 5-stage funnel bottleneck remediation in SOP 05 (EN & VI)', () => {
    const sop05 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'operations');
    expect(sop05).toBeDefined();

    const sentinelFunnelTokens = [
      'zai sentinel sweep --json',
      'zai mkt analytics --campaign <id> --pull-sophia',
      'STAGE_1_DEAD_HOOK_3S',
      '_ab_h1..h3',
      'STAGE_3_BRIDGE_FRICTION_DROP',
      'direct_302_bypass',
      'STAGE_4_VENDOR_CHECKOUT_OR_COOKIE_LEAK',
      'app.brand.com',
    ];

    for (const token of sentinelFunnelTokens) {
      expect(sop05?.contentEn, `Missing SOP-05 EN token: ${token}`).toContain(token);
      expect(sop05?.contentVi, `Missing SOP-05 VI token: ${token}`).toContain(token);
    }
  });

  it('documents 5-minute MASTER ZAi self-install, Single-Screen War-Room, and 347-Deal MASTER Vault in SOP 01 & SOP 04 (EN & VI)', () => {
    const sop01 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'quickstart');
    const sop04 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'billing');
    expect(sop01).toBeDefined();
    expect(sop04).toBeDefined();

    const sop01MasterTokens = [
      '/zai-atoz',
      'brew install node ffmpeg tmux',
      "curl -fsSL 'https://aff.mekongmind.com/api/zai/install'",
      'ZAI_SOPHIA_API_KEY',
      'FAL_KEY',
      'OPENROUTER_API_KEY',
      'ZAI_OPERATOR_HANDLE',
      '~/.zai/bin/zai doctor',
      "~/.zai/bin/zai cockpit --profile '<your_email_handle>'",
      'SANDBOX:HERMETIC',
      'Option + A',
      'Option + ←/→',
      'Option + Q',
      'Drag-to-Copy',
      'Cmd+V',
      'Option+C',
      'Option+M',
      'Fn+Option',
      '347',
      '3840x2160',
      '2160x3840',
    ];

    for (const token of sop01MasterTokens) {
      expect(sop01?.contentEn, `Missing SOP-01 EN MASTER token: ${token}`).toContain(token);
      expect(sop01?.contentVi, `Missing SOP-01 VI MASTER token: ${token}`).toContain(token);
    }

    const sop04MasterTokens = [
      '100 FirstPromoter + 100 Rewardful + 147 In-House Direct',
      '~/.zai/bin/zai cockpit',
      'Option+A',
    ];
    for (const token of sop04MasterTokens) {
      expect(sop04?.contentEn, `Missing SOP-04 EN MASTER token: ${token}`).toContain(token);
      expect(sop04?.contentVi, `Missing SOP-04 VI MASTER token: ${token}`).toContain(token);
    }
  });
});

describe('Runbook Query & Export Utilities', () => {
  it('lists metadata for all 10 runbooks', () => {
    const metadata = listRunbooks('en');
    expect(metadata).toHaveLength(10);
    expect(metadata[0]).toMatchObject({
      id: 'sop-01',
      slug: 'quickstart',
      number: '01',
    });
  });

  it('retrieves runbooks by slug, id, or number and returns null for unknown identifiers', () => {
    expect(getRunbookBySlug('quickstart')?.id).toBe('sop-01');
    expect(getRunbookBySlug('  SOP-05  ')?.slug).toBe('operations');
    expect(getRunbookBySlug('06')?.slug).toBe('troubleshooting');
    expect(getRunbookBySlug('non-existent-slug')).toBeNull();
  });

  it('exports markdown, printable HTML, and master dossier in both EN and VI', () => {
    const mdEn = exportRunbookMarkdown('quickstart', 'en');
    const mdVi = exportRunbookMarkdown('quickstart', 'vi');
    expect(mdEn).toContain('15-Minute First-Dollar Quickstart');
    expect(mdVi).toContain('Khởi Động 15 Phút');
    expect(exportRunbookMarkdown('missing', 'en')).toBeNull();

    const htmlEn = exportRunbookHtml('operations', 'en');
    const htmlVi = exportRunbookHtml('operations', 'vi');
    expect(htmlEn).toContain('<html lang="en">');
    expect(htmlEn).toContain('Last Verified: 2026-12-23');
    expect(htmlVi).toContain('<html lang="vi">');
    expect(exportRunbookHtml('missing', 'vi')).toBeNull();

    const dossierEn = exportAllRunbooksMarkdown('en');
    const dossierVi = exportAllRunbooksMarkdown('vi');
    expect(dossierEn).toContain('MASTER OPERATIONAL RUNBOOK DOSSIER');
    expect(dossierEn).toContain('#sop-10');
    expect(dossierVi).toContain('#sop-10');
  });
});
