import { describe, expect, it } from 'vitest';
import {
  evaluateNoSaasSurfaceGate,
  isApache2OssEdition,
  isNoSaasModeActive,
  isNowPaymentsCheckoutEnabled,
  isPublicMultiTenantSignupEnabled,
  isPublicSelfServeSaasEnabled,
  NO_SAAS_DEFAULT_ENABLED,
  NO_SAAS_TURNKEY_POSITIONING,
  OPEN_SOURCE_BYOC_TURNKEY_COPY,
} from '../no-saas-mode';

describe('no-saas-mode', () => {
  it('defaults to NO-SaaS fail-closed with bilingual Apache-2.0 Turnkey positioning', () => {
    expect(NO_SAAS_DEFAULT_ENABLED).toBe(true);
    expect(OPEN_SOURCE_BYOC_TURNKEY_COPY.license).toBe('Apache-2.0');
    expect(OPEN_SOURCE_BYOC_TURNKEY_COPY.vi).toContain('Open-Source BYOC Video Engine (Apache-2.0)');
    expect(OPEN_SOURCE_BYOC_TURNKEY_COPY.en).toContain('Open-Source BYOC Video Engine (Apache-2.0)');
    expect(NO_SAAS_TURNKEY_POSITIONING).toBe(OPEN_SOURCE_BYOC_TURNKEY_COPY);

    const emptyEnv = {};
    expect(isNoSaasModeActive(emptyEnv)).toBe(true);
    expect(isPublicSelfServeSaasEnabled(emptyEnv)).toBe(false);
    expect(isNowPaymentsCheckoutEnabled(emptyEnv)).toBe(false);
    expect(isPublicMultiTenantSignupEnabled(emptyEnv)).toBe(false);
  });

  it('blocks NOWPayments checkout (503), PayOS VN QR (503), and public signup (403) in default NO-SaaS mode', () => {
    const checkout = evaluateNoSaasSurfaceGate('nowpayments_checkout', {});
    expect(checkout.allowed).toBe(false);
    expect(checkout.httpStatus).toBe(503);
    expect(checkout.code).toBe('NO_SAAS_BYOC_MODE_ACTIVE');
    expect(checkout.messageVi).toContain('Open-Source BYOC Video Engine (Apache-2.0)');
    expect(checkout.messageEn).toContain('Open-Source BYOC Video Engine (Apache-2.0)');

    const payos = evaluateNoSaasSurfaceGate('payos_vn_qr', { FEATURE_PAYOS: 'true' });
    expect(payos.allowed).toBe(false);
    expect(payos.httpStatus).toBe(503);
    expect(payos.code).toBe('NO_SAAS_BYOC_MODE_ACTIVE');

    const signup = evaluateNoSaasSurfaceGate('public_multitenant_signup', {});
    expect(signup.allowed).toBe(false);
    expect(signup.httpStatus).toBe(403);
    expect(signup.code).toBe('NO_SAAS_BYOC_MODE_ACTIVE');
  });

  it('stays strictly fail-closed when SOPHIA_EDITION is apache2_oss even if billing flag is set', () => {
    const ossEnv = {
      SOPHIA_EDITION: 'apache2_oss',
      FEATURE_PUBLIC_SAAS_BILLING: 'true',
      FEATURE_PAYOS: 'true',
    };

    expect(isApache2OssEdition(ossEnv)).toBe(true);
    expect(isNoSaasModeActive(ossEnv)).toBe(true);
    expect(isPublicSelfServeSaasEnabled(ossEnv)).toBe(false);
    expect(evaluateNoSaasSurfaceGate('nowpayments_checkout', ossEnv).allowed).toBe(false);
    expect(evaluateNoSaasSurfaceGate('public_multitenant_signup', ossEnv).allowed).toBe(false);
    expect(evaluateNoSaasSurfaceGate('payos_vn_qr', ossEnv).allowed).toBe(false);
  });

  it('allows explicit FEATURE_PUBLIC_SAAS_BILLING=true override outside apache2_oss for isolated billing tests', () => {
    const testEnv = { FEATURE_PUBLIC_SAAS_BILLING: 'true' };

    expect(isNoSaasModeActive(testEnv)).toBe(false);
    expect(isPublicSelfServeSaasEnabled(testEnv)).toBe(true);
    expect(isNowPaymentsCheckoutEnabled(testEnv)).toBe(true);
    expect(isPublicMultiTenantSignupEnabled(testEnv)).toBe(true);

    expect(evaluateNoSaasSurfaceGate('nowpayments_checkout', testEnv)).toMatchObject({
      allowed: true,
      httpStatus: 200,
    });
    expect(evaluateNoSaasSurfaceGate('public_multitenant_signup', testEnv)).toMatchObject({
      allowed: true,
      httpStatus: 200,
    });
    // PayOS remains fail-closed 503 unless FEATURE_PAYOS === 'true'
    expect(evaluateNoSaasSurfaceGate('payos_vn_qr', testEnv)).toMatchObject({
      allowed: false,
      httpStatus: 503,
    });
    expect(
      evaluateNoSaasSurfaceGate('payos_vn_qr', { ...testEnv, FEATURE_PAYOS: 'true' }),
    ).toMatchObject({
      allowed: true,
      httpStatus: 200,
    });
  });

  it('stays fail-closed when FEATURE_PUBLIC_SAAS_BILLING is false or non-boolean string', () => {
    expect(isNoSaasModeActive({ FEATURE_PUBLIC_SAAS_BILLING: 'false' })).toBe(true);
    expect(isNoSaasModeActive({ FEATURE_PUBLIC_SAAS_BILLING: '1' })).toBe(true);
  });
});
