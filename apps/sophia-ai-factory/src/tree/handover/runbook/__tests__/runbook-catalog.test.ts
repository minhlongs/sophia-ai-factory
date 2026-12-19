import { describe, expect, it } from 'vitest';
import { RUNBOOK_CATALOG, SOP_06_TROUBLESHOOTING } from '../index';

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
  '/api/postback/partnerstack',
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
] as const;

describe('RUNBOOK_CATALOG (10 Bilingual 2026 Operational SOPs)', () => {
  it('contains all 10 SOPs with preserved slugs and 2026-12-18 verification date', () => {
    expect(RUNBOOK_CATALOG).toHaveLength(10);
    expect(RUNBOOK_CATALOG.map((sop) => sop.slug)).toEqual([...EXPECTED_SLUGS]);
    for (const sop of RUNBOOK_CATALOG) {
      expect(sop.lastVerified).toBe('2026-12-18');
      expect(sop.contentEn.length).toBeGreaterThan(200);
      expect(sop.contentVi.length).toBeGreaterThan(200);
    }
  });

  it('contains zero stale RESEND_API_KEY, Edge-TTS, or s3://sophia-videos references across all 10 SOPs', () => {
    for (const sop of RUNBOOK_CATALOG) {
      const combined = `${sop.summaryEn}\n${sop.summaryVi}\n${sop.contentEn}\n${sop.contentVi}`;
      expect(combined).not.toContain('RESEND_API_KEY');
      expect(combined).not.toContain('Edge-TTS');
      expect(combined).not.toContain('s3://sophia-videos');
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

  it('documents all 7 canonical S2S postback endpoints in SOP 08 (EN & VI)', () => {
    const sop08 = RUNBOOK_CATALOG.find((sop) => sop.slug === 'disaster-recovery');
    expect(sop08).toBeDefined();
    for (const endpoint of REQUIRED_S2S_ENDPOINTS) {
      expect(sop08?.contentEn).toContain(endpoint);
      expect(sop08?.contentVi).toContain(endpoint);
    }
  });

  it('documents all self-serve creator & operator troubleshooting error codes in SOP 06 (EN & VI)', () => {
    for (const code of REQUIRED_ERROR_CODES) {
      expect(SOP_06_TROUBLESHOOTING.contentEn).toContain(code);
      expect(SOP_06_TROUBLESHOOTING.contentVi).toContain(code);
    }
  });
});
