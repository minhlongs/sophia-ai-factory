/**
 * Canonical Public Product Truth — Single Source of Truth for Sophia AI Factory.
 * Layer: seed/config (zero upward imports).
 */

export type PublicProductLocale = 'vi' | 'en';
export type PublicProductTrackKey = 'community' | 'turnkey';
export interface BilingualText { readonly vi: string; readonly en: string; }

export interface PublicProductTrackDescriptor {
  readonly id: 'community_apache2_byoc' | 'turnkey_handover_zai_mcp';
  readonly license: string;
  readonly platformFeeUsd: number | null;
  readonly title: BilingualText;
  readonly subtitle: BilingualText;
  readonly summary: BilingualText;
  readonly highlights: Readonly<Record<PublicProductLocale, readonly string[]>>;
}

export interface PublicCapabilityPillar {
  readonly id: string;
  readonly index: 1 | 2 | 3 | 4 | 5 | 6;
  readonly title: BilingualText;
  readonly outcome: BilingualText;
}

export const PUBLIC_PRODUCT_TRUTH = {
  productName: 'Sophia AI Factory',
  deliveryMode: 'no_saas_byoc_default',
  urls: {
    canonicalOrigin: 'https://aff.mekongmind.com',
    publicGithubRepoUrl: 'https://github.com/minhlongs/sophia-ai-factory',
    quickstartPath: '/guide',
    turnkeyContactPath: '/contact?intent=turnkey-zai-key',
    operatorLoginPath: '/login',
  },
  counts: {
    sophiaCloudMcpTools: 15,
    zaiLocalMcpTools: 33,
    zaiCoreProfileMcpTools: 12,
    dualTotalMcpTools: 48,
    zaiCliTopCommands: 29,
    zaiMktSubcommands: 23,
    directBrandStacks: 6,
    buyerVideoLocales: 12,
  },
  tracks: {
    community: {
      id: 'community_apache2_byoc',
      license: 'Apache-2.0',
      platformFeeUsd: 0,
      title: { vi: 'Open-Source BYOC Video Engine (Apache-2.0)', en: 'Open-Source BYOC Video Engine (Apache-2.0)' },
      subtitle: { vi: '$0 phí nền tảng · 1-Key $10 FAL_KEY · Tự vận hành 100%', en: '$0 platform fee · 1-Key $10 FAL_KEY · 100% self-hosted' },
      summary: {
        vi: 'Động cơ dựng video affiliate mã nguồn mở Apache-2.0 với BasicLocalStrategy 1-hook, 4-Tab Video Studio, HyperFrames 60fps, Dual-Read GEO Hub, @Sophia_Bbot và 15 công cụ /api/mcp.',
        en: 'Open-source Apache-2.0 affiliate video engine with BasicLocalStrategy 1-hook storyboard, 4-Tab Video Studio, HyperFrames 60fps, Dual-Read GEO Hub, @Sophia_Bbot, and 15 /api/mcp tools.',
      },
      highlights: {
        vi: [
          'Giấy phép Apache-2.0, $0 phí nền tảng, 0% markup chi phí API AI',
          '1-Key $10 FAL_KEY Pay-As-You-Go, BasicLocalStrategy + 4-Tab Video Studio + HyperFrames 60fps',
          'Dual-Read GEO Hub, @Sophia_Bbot và 15 công cụ HTTP /api/mcp (MCP 2025-03-26)',
          'Tùy chọn nối ZAI_MCP_ENDPOINT + ZAI_MCP_KEY qua RemoteZAiMcpAdapter (fallback nội bộ 4500ms)',
        ],
        en: [
          'Apache-2.0 license, $0 platform fee, 0% AI API markup',
          '1-Key $10 FAL_KEY Pay-As-You-Go, BasicLocalStrategy + 4-Tab Video Studio + HyperFrames 60fps',
          'Dual-Read GEO Hub, @Sophia_Bbot, and 15 /api/mcp HTTP tools (MCP 2025-03-26)',
          'Optional ZAI_MCP_ENDPOINT + ZAI_MCP_KEY via RemoteZAiMcpAdapter (4500ms local fallback)',
        ],
      },
    },
    turnkey: {
      id: 'turnkey_handover_zai_mcp',
      license: 'Direct B2B Handover Contract',
      platformFeeUsd: null,
      title: { vi: 'Gói Bàn Giao Turnkey SOPs & ZAi MCP Key', en: 'Turnkey Operator Handover SOPs & ZAi MCP Key' },
      subtitle: { vi: '29 lệnh ZAi CLI · 48 công cụ Dual MCP (33 zai-local + 15 Sophia)', en: '29 ZAi CLI commands · 48 Dual MCP tools (33 zai-local + 15 Sophia)' },
      summary: {
        vi: 'Bàn giao vận hành trọn gói gồm SOPs triển khai, ZAI_MCP_KEY và Private ZAi Workstation (29 lệnh CLI, 23 lệnh con zai mkt, 33 công cụ zai-local với cấu hình 12-Core giảm >= 55% dung lượng ngữ cảnh).',
        en: 'Turnkey operator handover combining deployment SOPs, ZAI_MCP_KEY, and Private ZAi Workstation (29 CLI commands, 23 zai mkt subcommands, 33 zai-local stdio MCP tools with 12-Core profile saving >= 55% context bytes).',
      },
      highlights: {
        vi: [
          '29 lệnh ZAi CLI (gồm zai atoz và 23 lệnh con zai mkt)',
          '48 công cụ Dual Local/Cloud MCP: 33 zai-local stdio + 15 Sophia /api/mcp',
          'Cấu hình 12-Core progressive profile tiết kiệm >= 55% dung lượng ngữ cảnh agent',
          'Kết nối hộp đen zai_compile_viral_pack qua ZAI_MCP_KEY với fallback 4500ms',
        ],
        en: [
          '29 ZAi CLI commands (including zai atoz and 23 zai mkt subcommands)',
          '48 Dual Local/Cloud MCP tools: 33 zai-local stdio + 15 Sophia /api/mcp',
          '12-Core progressive MCP profile saving >= 55% agent context bytes',
          'Black-box zai_compile_viral_pack via ZAI_MCP_KEY with 4500ms graceful fallback',
        ],
      },
    },
  } as const satisfies Record<PublicProductTrackKey, PublicProductTrackDescriptor>,
  capabilityPillars: [
    {
      id: 'direct-brand-radar-safety-shield',
      index: 1,
      title: { vi: 'Direct-Brand SaaS Deal Radar & Safety Shield v3', en: 'Direct-Brand SaaS Deal Radar & Safety Shield v3' },
      outcome: {
        vi: 'Trần bảo vệ 95.5% trên 6 hạ tầng SaaS trực tiếp (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom) — không sàn trung gian, không cần Shopify, dò 2-hop OAuth/ITP, sentinel 24/7 và creator tự rút 100% hoa hồng.',
        en: '95.5% protection ceiling across 6 direct SaaS stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom) — zero intermediary marketplaces, zero Shopify required, 2-hop OAuth/ITP guard, 24/7 sentinel, and 100% direct brand-portal withdrawals.',
      },
    },
    {
      id: 'de-ai-realism-post-production',
      index: 2,
      title: { vi: 'De-AI Realism & Hậu Kỳ Talking-Head', en: 'De-AI Realism & Talking-Head Post-Production' },
      outcome: {
        vi: 'Cắt khoảng lặng hơi thở tự nhiên, âm thanh foley 48kHz, phụ đề né khuôn mặt tự động, lọc nhịp chuyển động và xuất 60fps có shutter-blur.',
        en: 'Natural breath-pause trimming, 48kHz procedural diegetic foley audio, face-safe dynamic caption dodge, motion/tempo cadence prefiltering, and 60fps shutter-blur rendering.',
      },
    },
    {
      id: 'byok-budget-guard-hook-matrix',
      index: 3,
      title: { vi: 'Kiểm Soát Ngân Sách BYOK & Ma Trận 3-in-1 Hook', en: 'Scene-Locked BYOK Budget Guard & 3-in-1 Hook Matrix' },
      outcome: {
        vi: 'Dùng chung thân video live-UI cho 3 biến thể hook giúp tiết kiệm 38%–55% chi phí BYOK, khóa trần chi phí theo cent và tự sửa từng cảnh lỗi mà không render lại toàn bộ.',
        en: 'Shared live-UI body with 3-in-1 hook variants saving 38%–55% BYOK spend, integer-cent cost ceiling, and selective failed-scene auto-repair without re-rendering full videos.',
      },
    },
    {
      id: 'broadcast-mastering-c2pa',
      index: 4,
      title: { vi: 'Chuẩn Phát Sóng, Safe-Zone 4 Cạnh & C2PA', en: 'Broadcast Loudness, 4-Edge Safe-Zone Mastering & C2PA' },
      outcome: {
        vi: 'Master âm thanh -14 LUFS / -1.0 dBTP (192kHz true-peak), kiểm tra safe-zone bất đối xứng 4 cạnh, bảng duyệt ảnh 3x2 offline, 5-pass VLM QA và ký nguồn C2PA MP4.',
        en: '-14 LUFS / -1.0 dBTP 192kHz true-peak audio mastering, platform asymmetric 4-edge safe-zone verification, 3x2 offline contact sheet, 5-pass VLM QA, and C2PA MP4 signing.',
      },
    },
    {
      id: 'retention-intelligence-edl',
      index: 5,
      title: { vi: 'Trí Tuệ Giữ Chân YouTube & Shorts EDL', en: 'YouTube & Short-Form Retention Intelligence' },
      outcome: {
        vi: 'Chấm điểm hook nói song ngữ theo điểm yếu nhất, kiểm tra đóng gói Title x Thumbnail x 160 ký tự, đối chiếu điểm rơi CSV với phụ đề .srt và tách 1 video dài thành 3–5 Shorts EDL sạch.',
        en: 'Bilingual spoken-hook weakest-link scoring, Title x Thumbnail x 160-char fold packaging linter, CSV retention-cliff to .srt transcript correlation, and 1-Long -> 3-5 Shorts clean EDL extraction.',
      },
    },
    {
      id: 'dual-read-geo-citability',
      index: 6,
      title: { vi: 'Dual-Read GEO Hub & Khả Năng Trích Dẫn AI', en: 'Programmatic Dual-Read GEO Hub & AI Crawler Citability' },
      outcome: {
        vi: 'Hub Dual-Read (/review, /compare, /best, /deals + /md), đoạn mở đầu Answer-First <= 45 từ, tách bot trích dẫn tìm kiếm với bot huấn luyện theo RFC 9309, kỷ luật chứng cứ SHA-256 và tường lửa nội dung ẩn.',
        en: 'Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md), <= 45-word Answer-First leads, RFC 9309 search-vs-training bot separation, SHA-256 dated claim discipline, and markdown/skill hidden-content firewall.',
      },
    },
  ] as const satisfies readonly PublicCapabilityPillar[],
} as const;

export function getPublicProductTrack(track: PublicProductTrackKey, locale: PublicProductLocale) {
  const item = PUBLIC_PRODUCT_TRUTH.tracks[track];
  return { id: item.id, license: item.license, platformFeeUsd: item.platformFeeUsd, title: item.title[locale], subtitle: item.subtitle[locale], summary: item.summary[locale], highlights: item.highlights[locale] };
}

export function getPublicCapabilityPillars(locale: PublicProductLocale) {
  return PUBLIC_PRODUCT_TRUTH.capabilityPillars.map((p) => ({ id: p.id, index: p.index, title: p.title[locale], outcome: p.outcome[locale] }));
}

export function formatDualMcpSummary(locale: PublicProductLocale): string {
  const c = PUBLIC_PRODUCT_TRUTH.counts;
  return locale === 'vi'
    ? `${c.zaiCliTopCommands} lệnh CLI + ${c.dualTotalMcpTools} công cụ Dual MCP (${c.zaiLocalMcpTools} zai-local [${c.zaiCoreProfileMcpTools}-Core] + ${c.sophiaCloudMcpTools} Sophia /api/mcp)`
    : `${c.zaiCliTopCommands} CLI commands + ${c.dualTotalMcpTools} Dual MCP tools (${c.zaiLocalMcpTools} zai-local [${c.zaiCoreProfileMcpTools}-Core] + ${c.sophiaCloudMcpTools} Sophia /api/mcp)`;
}

export function buildPublicProductUrl(pathname: string): string {
  return `${PUBLIC_PRODUCT_TRUTH.urls.canonicalOrigin}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
}
