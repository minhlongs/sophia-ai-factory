/**
 * Pro Video Optional BYOK Provider Catalog, Key Validators & Bundle Resolver.
 * Zero-COGS ($0.00 Sophia spend) BYOK slots in AES-GCM-256 `user_api_keys`.
 */

import { verifyWorkspaceAccess } from '@/seed/auth/workspace';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';

export const PRO_VIDEO_BYOK_PROVIDERS = ['screenshotone', 'urlbox', 'shotstack', 'creatomate'] as const;
export type ProVideoByokProvider = (typeof PRO_VIDEO_BYOK_PROVIDERS)[number];
export type ProVideoProviderCategory = 'live_ui_scroll_capture' | 'cloud_multilayer_nle';

export interface BilingualText {
  readonly vi: string;
  readonly en: string;
}

export interface ProVideoProviderSpec {
  readonly id: ProVideoByokProvider;
  readonly category: ProVideoProviderCategory;
  readonly optional: true;
  readonly estimatedCustomerCostPerVideoUsd: string;
  readonly sophiaOperatorCogsUsd: '$0.00';
  readonly docsUrl: string;
  readonly label: BilingualText;
  readonly description: BilingualText;
}

export const PRO_VIDEO_BYOK_CATALOG: Readonly<Record<ProVideoByokProvider, ProVideoProviderSpec>> = {
  screenshotone: {
    id: 'screenshotone', category: 'live_ui_scroll_capture', optional: true,
    estimatedCustomerCostPerVideoUsd: '$0.01', sophiaOperatorCogsUsd: '$0.00',
    docsUrl: 'https://screenshotone.com/docs/getting-started/',
    label: { vi: 'ScreenshotOne — Quay cuộn trang SaaS 60fps', en: 'ScreenshotOne — 60fps Live SaaS Scroll Capture' },
    description: {
      vi: 'Tự động quay video MP4 cuộn mượt 60fps cho landing page SaaS có JS động bằng khóa BYOK của bạn.',
      en: 'Captures smooth 60fps scrolling MP4 walkthroughs of JS-hydrated SaaS landing pages using your own BYOK key.',
    },
  },
  urlbox: {
    id: 'urlbox', category: 'live_ui_scroll_capture', optional: true,
    estimatedCustomerCostPerVideoUsd: '$0.015', sophiaOperatorCogsUsd: '$0.00',
    docsUrl: 'https://urlbox.com/docs/overview',
    label: { vi: 'Urlbox — Quay màn hình web độ phân giải cao', en: 'Urlbox — High-DPI Live Web Video Capture' },
    description: {
      vi: 'Phương án dự phòng tự động quay cuộn trang web SaaS chuẩn retina MP4 không cần trình duyệt cục bộ.',
      en: 'Fallback headless capture for retina MP4 SaaS landing page scroll recordings with zero local browser overhead.',
    },
  },
  shotstack: {
    id: 'shotstack', category: 'cloud_multilayer_nle', optional: true,
    estimatedCustomerCostPerVideoUsd: '$0.07', sophiaOperatorCogsUsd: '$0.00',
    docsUrl: 'https://shotstack.io/docs/guide/getting-started/core-concepts/',
    label: { vi: 'Shotstack — Dựng video đa lớp HTML5 trên cloud', en: 'Shotstack — Headless Cloud Multi-Layer HTML5 NLE' },
    description: {
      vi: 'Mở khóa ghép đồ họa chuyển động HTML5, PiP và phụ đề tự động 100% trên server cho Telegram Bot & Cron.',
      en: 'Unlocks 100% server-side HTML5 motion graphics, PiP compositing, and automated renders for Telegram Bot & Cron.',
    },
  },
  creatomate: {
    id: 'creatomate', category: 'cloud_multilayer_nle', optional: true,
    estimatedCustomerCostPerVideoUsd: '$0.09', sophiaOperatorCogsUsd: '$0.00',
    docsUrl: 'https://creatomate.com/docs/api/introduction',
    label: { vi: 'Creatomate — Kết xuất template video thương mại', en: 'Creatomate — Cloud Commercial Video Template NLE' },
    description: {
      vi: 'Phương án dựng video đa lớp theo template trên cloud với hoạt ảnh mượt và ghép PiP tự động.',
      en: 'Cloud template-based multi-layer video rendering with smooth motion animations and automated PiP compositing.',
    },
  },
};

export function isProVideoByokProvider(value: string): value is ProVideoByokProvider {
  return (PRO_VIDEO_BYOK_PROVIDERS as readonly string[]).includes(value);
}

export type ProVideoByokKeyValidationErrorCode =
  | 'EMPTY_KEY'
  | 'WHITESPACE_OR_CONTROL_CHARS'
  | 'KEY_TOO_SHORT'
  | 'KEY_TOO_LONG'
  | 'URL_PASTED_INSTEAD_OF_KEY';

export type ProVideoByokKeyValidationResult =
  | { readonly ok: true; readonly trimmedKey: string }
  | { readonly ok: false; readonly code: ProVideoByokKeyValidationErrorCode; readonly message: string };

const MIN_PRO_VIDEO_KEY_LENGTH = 12;
const MAX_PRO_VIDEO_KEY_LENGTH = 512;

function hasDisallowedKeyChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x21 || code > 0x7e) return true;
  }
  return false;
}

export function validateProVideoByokKeyFormat(
  provider: ProVideoByokProvider,
  rawKey: string,
): ProVideoByokKeyValidationResult {
  const trimmedKey = rawKey.trim();
  if (!trimmedKey) {
    return { ok: false, code: 'EMPTY_KEY', message: `${provider} API key cannot be empty.` };
  }
  if (/^https?:\/\//i.test(trimmedKey)) {
    return { ok: false, code: 'URL_PASTED_INSTEAD_OF_KEY', message: `Paste your ${provider} API key rather than a web URL.` };
  }
  if (trimmedKey.length > MAX_PRO_VIDEO_KEY_LENGTH) {
    return { ok: false, code: 'KEY_TOO_LONG', message: `${provider} API key must not exceed ${MAX_PRO_VIDEO_KEY_LENGTH} characters.` };
  }
  if (hasDisallowedKeyChars(trimmedKey)) {
    return { ok: false, code: 'WHITESPACE_OR_CONTROL_CHARS', message: `${provider} API key must contain only printable ASCII without spaces.` };
  }
  if (trimmedKey.length < MIN_PRO_VIDEO_KEY_LENGTH) {
    return { ok: false, code: 'KEY_TOO_SHORT', message: `${provider} API key must be at least ${MIN_PRO_VIDEO_KEY_LENGTH} characters.` };
  }
  return { ok: true, trimmedKey };
}

export interface ResolvedProVideoKey<T extends ProVideoByokProvider> {
  readonly provider: T;
  readonly apiKey: string;
}

export interface OptionalProVideoByokBundle {
  readonly liveScrollCapture: ResolvedProVideoKey<'screenshotone' | 'urlbox'> | null;
  readonly cloudMultilayerNle: ResolvedProVideoKey<'shotstack' | 'creatomate'> | null;
}

interface LookupTarget {
  readonly ownerId: string;
  readonly tenantScope?: string;
}

const EMPTY_BUNDLE: OptionalProVideoByokBundle = { liveScrollCapture: null, cloudMultilayerNle: null };

async function resolveFirstAvailable<T extends ProVideoByokProvider>(
  targets: readonly LookupTarget[],
  providers: readonly T[],
  lookupFn: typeof lookupUserApiKey,
): Promise<ResolvedProVideoKey<T> | null> {
  for (const target of targets) {
    for (const provider of providers) {
      try {
        const result = target.tenantScope !== undefined
          ? await lookupFn(target.ownerId, provider, target.tenantScope)
          : await lookupFn(target.ownerId, provider);
        if (result.status === 'FOUND' && result.key.trim().length > 0) {
          return { provider, apiKey: result.key.trim() };
        }
      } catch {
        // Optional enhancer lookup degrades gracefully without throwing.
      }
    }
  }
  return null;
}

export async function resolveOptionalProVideoByokBundle(params: {
  userId: string | null | undefined;
  tenantId?: string | null;
  lookupFn?: typeof lookupUserApiKey;
  verifyAccessFn?: typeof verifyWorkspaceAccess;
}): Promise<OptionalProVideoByokBundle> {
  const cleanUserId = params.userId?.trim() ?? '';
  if (!cleanUserId) return EMPTY_BUNDLE;

  const targets: LookupTarget[] = [];
  if (params.tenantId !== undefined) {
    const cleanTenantId = params.tenantId?.trim() ?? '';
    const norm = cleanTenantId.toLowerCase();
    if (!norm || norm === 'all' || norm === '*') return EMPTY_BUNDLE;
    const verifyAccess = params.verifyAccessFn ?? verifyWorkspaceAccess;
    try {
      if (!(await verifyAccess(cleanTenantId, cleanUserId))) return EMPTY_BUNDLE;
    } catch {
      return EMPTY_BUNDLE;
    }
    targets.push({ ownerId: cleanUserId, tenantScope: cleanTenantId });
    if (cleanTenantId !== cleanUserId) targets.push({ ownerId: cleanTenantId });
  } else {
    targets.push({ ownerId: cleanUserId });
  }

  const lookupFn = params.lookupFn ?? lookupUserApiKey;
  const [liveScrollCapture, cloudMultilayerNle] = await Promise.all([
    resolveFirstAvailable(targets, ['screenshotone', 'urlbox'] as const, lookupFn),
    resolveFirstAvailable(targets, ['shotstack', 'creatomate'] as const, lookupFn),
  ]);
  return { liveScrollCapture, cloudMultilayerNle };
}
