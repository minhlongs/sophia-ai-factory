/**
 * Bilingual Messages for Open-Core Feature Gate Evaluations
 *
 * @module seed/config/edition-messages
 */

import type { OpenCoreFeatureSpec } from './open-core-manifest';

export function getFeatureGateMessages(
  feature: OpenCoreFeatureSpec,
  licensedTier?: string,
): {
  community: { vi: string; en: string };
  enterprise: { vi: string; en: string };
  cloud: { vi: string; en: string };
  locked: { vi: string; en: string };
} {
  const isEnterpriseOnly = feature.scope === 'ENTERPRISE_MASTER';
  const tierLabel = licensedTier ?? feature.minPaidTier;
  return {
    community: {
      vi: `Tính năng "${feature.titleVi}" nằm trong gói Open-Core miễn phí (Apache-2.0).`,
      en: `Feature "${feature.titleEn}" is included in the free Open-Core Community Edition (Apache-2.0).`,
    },
    enterprise: {
      vi: `Đã mở khóa thương mại cho "${feature.titleVi}" qua giấy phép RaaS (${tierLabel}).`,
      en: `Commercial feature "${feature.titleEn}" unlocked via verified RaaS license (${tierLabel}).`,
    },
    cloud: {
      vi: `Tính năng "${feature.titleVi}" đang hoạt động trên Sophia Cloud (${tierLabel}).`,
      en: `Feature "${feature.titleEn}" is active on Sophia Managed Cloud (${tierLabel}).`,
    },
    locked: {
      vi: isEnterpriseOnly
        ? `🔒 "${feature.titleVi}" kết nối qua Remote ZAi Black-Box MCP Key hoặc gói Turnkey SOPs (bản cốt lõi Apache-2.0 BYOC luôn chạy độc lập miễn phí).`
        : `☁️ "${feature.titleVi}" kết nối qua Remote ZAi Black-Box MCP Key hoặc cấu hình vận hành riêng (bản Apache-2.0 BYOC luôn chạy độc lập).`,
      en: isEnterpriseOnly
        ? `🔒 "${feature.titleEn}" connects via a Remote ZAi Black-Box MCP Key or Turnkey SOPs engagement (the Apache-2.0 BYOC engine runs standalone for free).`
        : `☁️ "${feature.titleEn}" connects via a Remote ZAi Black-Box MCP Key or operator-configured workspace (Apache-2.0 BYOC runs standalone).`,
    },
  };
}
