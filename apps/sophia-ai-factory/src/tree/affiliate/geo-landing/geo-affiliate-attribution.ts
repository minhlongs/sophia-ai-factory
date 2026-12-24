/**
 * Creator-Owned Attribution & High-Intent Direct Bypass Resolver.
 *
 * Strictly enforces:
 * - Zero `ref=sophia` injection on creator campaigns or public previews.
 * - Strict 8-character Base62 validation (`^[A-Za-z0-9]{8}$`) for `/api/track/[id]`.
 * - Optional 1-hop `?intent=direct` fast path only when the SaaS program allows
 *   direct high-intent redirects and a verified creator affiliate code is bound.
 *
 * Layer: tree/affiliate/geo-landing (imports seed & sibling tree only)
 * @module tree/affiliate/geo-landing/geo-affiliate-attribution
 */

import type { CreatorOutboundCta, GeoLocale } from './geo-affiliate-types';

export const TRACKING_LINK_ID_RE = /^[A-Za-z0-9]{8}$/;

export function sanitizeTrackCode(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return TRACKING_LINK_ID_RE.test(trimmed) ? trimmed : null;
}

export interface ResolveCreatorOutboundCtaInput {
  readonly brandName: string;
  readonly officialUrl: string;
  readonly locale: GeoLocale;
  readonly directHighIntentAllowed: boolean;
  readonly trackCode?: string | null;
  readonly d1TrackingLinkId?: string | null;
  readonly highIntentDirect?: boolean;
  readonly creatorAffiliateCodeBound?: boolean;
}

function trackedBadgeText(directBypassActive: boolean, isVi: boolean): string {
  if (directBypassActive) {
    return isVi
      ? 'Chuyển hướng trực tiếp 1-hop (High-Intent Direct)'
      : '1-Hop High-Intent Direct Redirect Active';
  }
  return isVi ? 'Đã gắn mã theo dõi creator sở hữu 100%' : 'Creator-Owned Attribution Bound';
}

function buildPublicPreviewCta(
  brandName: string,
  officialUrl: string,
  isVi: boolean,
): CreatorOutboundCta {
  return {
    href: officialUrl,
    rel: 'nofollow sponsored noopener noreferrer',
    mode: 'public_preview',
    trackingLinkId: null,
    directBypassActive: false,
    label: isVi ? `Mở trang chính thức ${brandName}` : `Visit Official ${brandName} Website`,
    badgeText: isVi
      ? 'Bản xem trước công khai • Không gắn ref trung gian'
      : 'Public Preview • Zero Platform Ref Injection',
    creatorBindingHint: isVi
      ? 'Dành cho Creator: chạy `zai handoff push-sophia` hoặc tạo chiến dịch trong Video Studio để tự động gắn liên kết `/api/track/[id]` thuộc quyền sở hữu của bạn.'
      : 'For Creators: run `zai handoff push-sophia` or publish from Video Studio to automatically bind your own `/api/track/[id]` attribution link.',
  };
}

export function resolveCreatorOutboundCta(
  input: ResolveCreatorOutboundCtaInput,
): CreatorOutboundCta {
  const isVi = input.locale === 'vi';
  const resolvedTrackingId =
    sanitizeTrackCode(input.trackCode) ?? sanitizeTrackCode(input.d1TrackingLinkId);

  if (!resolvedTrackingId) {
    return buildPublicPreviewCta(input.brandName, input.officialUrl, isVi);
  }

  const directBypassActive =
    input.directHighIntentAllowed &&
    input.highIntentDirect === true &&
    input.creatorAffiliateCodeBound === true;

  return {
    href: directBypassActive
      ? `/api/track/${resolvedTrackingId}?intent=direct`
      : `/api/track/${resolvedTrackingId}`,
    rel: 'nofollow sponsored noopener noreferrer',
    mode: directBypassActive ? 'creator_direct_bypass' : 'creator_tracked',
    trackingLinkId: resolvedTrackingId,
    directBypassActive,
    label: isVi
      ? `Truy cập ${input.brandName} qua link đối tác`
      : `Visit ${input.brandName} via Verified Partner Link`,
    badgeText: trackedBadgeText(directBypassActive, isVi),
    creatorBindingHint: null,
  };
}
