/**
 * NO-SaaS BYOC Feature-Gate & Turnkey Positioning Config
 *
 * Fail-closed guard for Vietnam 2027 compliance (VBHN 123/2026/VBHN-ND-NHNN &
 * ND 248/2026/ND-CP) and Apache-2.0 Open-Source BYOC Video Engine distribution.
 * Disables public self-serve USDT checkout, open multi-tenant signup, and VN QR
 * rails by default without deleting tested billing code prematurely.
 *
 * Layer: seed/config (zero upward imports)
 * @module seed/config/no-saas-mode
 */

export const NO_SAAS_DEFAULT_ENABLED = true as const;

export const OPEN_SOURCE_BYOC_TURNKEY_COPY = {
  license: 'Apache-2.0',
  deliveryModel: 'byoc_open_source_plus_turnkey_sops',
  vi: 'Open-Source BYOC Video Engine (Apache-2.0) + Gói Bàn Giao Turnkey SOPs & ZAi MCP Key',
  en: 'Open-Source BYOC Video Engine (Apache-2.0) + Turnkey Handover SOPs & ZAi MCP Key',
} as const;

export const NO_SAAS_TURNKEY_POSITIONING = OPEN_SOURCE_BYOC_TURNKEY_COPY;

export type NoSaasSurface =
  | 'nowpayments_checkout'
  | 'public_multitenant_signup'
  | 'payos_vn_qr';

export type NoSaasEnv = Readonly<Record<string, string | undefined>>;

export type NoSaasSurfaceGateResult =
  | {
      readonly allowed: true;
      readonly surface: NoSaasSurface;
      readonly httpStatus: 200;
      readonly code: 'PUBLIC_SAAS_SURFACE_ENABLED';
      readonly messageVi: string;
      readonly messageEn: string;
    }
  | {
      readonly allowed: false;
      readonly surface: NoSaasSurface;
      readonly httpStatus: 403 | 503;
      readonly code: 'NO_SAAS_BYOC_MODE_ACTIVE';
      readonly messageVi: string;
      readonly messageEn: string;
    };

function resolveEnv(env?: NoSaasEnv): NoSaasEnv {
  return env ?? (typeof process !== 'undefined' ? process.env : {});
}

/** Returns true when running the strict Apache-2.0 Open-Source edition. */
export function isApache2OssEdition(env?: NoSaasEnv): boolean {
  const source = resolveEnv(env);
  return (source.SOPHIA_EDITION ?? '').trim().toLowerCase() === 'apache2_oss';
}

/**
 * Returns true when NO-SaaS BYOC mode is active (default fail-closed).
 * - Always true when `SOPHIA_EDITION === 'apache2_oss'`.
 * - Can only be disabled via explicit `FEATURE_PUBLIC_SAAS_BILLING === 'true'`
 *   outside the Apache-2.0 OSS edition (e.g. isolated billing unit tests).
 */
export function isNoSaasModeActive(env?: NoSaasEnv): boolean {
  const source = resolveEnv(env);
  if (isApache2OssEdition(source)) {
    return true;
  }
  if (source.FEATURE_PUBLIC_SAAS_BILLING === 'true') {
    return false;
  }
  return NO_SAAS_DEFAULT_ENABLED;
}

/** True only when public self-serve SaaS billing & signup are explicitly enabled. */
export function isPublicSelfServeSaasEnabled(env?: NoSaasEnv): boolean {
  return !isNoSaasModeActive(env);
}

/** True only when public NOWPayments USDT checkout is permitted. */
export function isNowPaymentsCheckoutEnabled(env?: NoSaasEnv): boolean {
  return isPublicSelfServeSaasEnabled(env);
}

/** True only when open public multi-tenant /signup is permitted. */
export function isPublicMultiTenantSignupEnabled(env?: NoSaasEnv): boolean {
  return isPublicSelfServeSaasEnabled(env);
}

const BLOCKED_MESSAGES: Readonly<
  Record<NoSaasSurface, { readonly httpStatus: 403 | 503; readonly vi: string; readonly en: string }>
> = {
  nowpayments_checkout: {
    httpStatus: 503,
    vi: `Cổng thanh toán SaaS tự phục vụ đang tắt ở chế độ NO-SaaS. ${OPEN_SOURCE_BYOC_TURNKEY_COPY.vi}.`,
    en: `Public self-serve SaaS checkout is disabled in NO-SaaS mode. ${OPEN_SOURCE_BYOC_TURNKEY_COPY.en}.`,
  },
  public_multitenant_signup: {
    httpStatus: 403,
    vi: `Đăng ký công khai đa người dùng đang đóng ở chế độ NO-SaaS. ${OPEN_SOURCE_BYOC_TURNKEY_COPY.vi}.`,
    en: `Public multi-tenant signup is closed in NO-SaaS mode. ${OPEN_SOURCE_BYOC_TURNKEY_COPY.en}.`,
  },
  payos_vn_qr: {
    httpStatus: 503,
    vi: `Cổng thanh toán QR nội địa đang tạm dừng ở chế độ NO-SaaS. ${OPEN_SOURCE_BYOC_TURNKEY_COPY.vi}.`,
    en: `Domestic QR payment rails are disabled in NO-SaaS mode. ${OPEN_SOURCE_BYOC_TURNKEY_COPY.en}.`,
  },
};

/**
 * Evaluates whether a SaaS billing or signup surface is permitted.
 * Fails closed with 503 (billing/QR) or 403 (public signup) in NO-SaaS / Apache-2.0 mode.
 */
export function evaluateNoSaasSurfaceGate(
  surface: NoSaasSurface,
  env?: NoSaasEnv,
): NoSaasSurfaceGateResult {
  const source = resolveEnv(env);
  const blocked = BLOCKED_MESSAGES[surface];

  if (isNoSaasModeActive(source)) {
    return {
      allowed: false,
      surface,
      httpStatus: blocked.httpStatus,
      code: 'NO_SAAS_BYOC_MODE_ACTIVE',
      messageVi: blocked.vi,
      messageEn: blocked.en,
    };
  }

  if (surface === 'payos_vn_qr' && source.FEATURE_PAYOS !== 'true') {
    return {
      allowed: false,
      surface,
      httpStatus: 503,
      code: 'NO_SAAS_BYOC_MODE_ACTIVE',
      messageVi: blocked.vi,
      messageEn: blocked.en,
    };
  }

  return {
    allowed: true,
    surface,
    httpStatus: 200,
    code: 'PUBLIC_SAAS_SURFACE_ENABLED',
    messageVi: 'Chế độ kiểm thử SaaS công khai đang được bật tường minh.',
    messageEn: 'Public SaaS surface is explicitly enabled for this environment.',
  };
}
