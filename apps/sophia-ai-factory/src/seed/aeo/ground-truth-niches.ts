/**
 * Ground-Truth Niche Catalog covering all 51 NICHE_SLUGS in bilingual VI/EN.
 * Layer: seed/aeo
 */

import { NICHE_SLUGS, NICHE_LABELS, type NicheSlug } from '@/seed/config/niche-list';
import { TIER_CONFIGS } from '@/seed/config/tiers/tier-configs';
import { SOPHIA_BASE_URL, VERIFIED_ISO_DATE, AFFILIATE_NETWORKS_LIST, GLOBAL_VIDEO_LOCALES } from './ground-truth-catalog';
import { buildEeatTelemetryProof } from './eeat-telemetry-proof';
import type { AeoLocale, DualReadPagePayload } from './aeo-types';

export function isKnownNicheSlug(slug: string): slug is NicheSlug {
  return NICHE_SLUGS.includes(slug);
}

export function buildNicheHubPayload(locale: AeoLocale): DualReadPagePayload {
  const isVi = locale === 'vi';
  return {
    pageKey: `ai-video-hub-${locale}`,
    surface: 'ai-video-hub',
    locale,
    canonicalUrl: `${SOPHIA_BASE_URL}/${locale}/ai-video`,
    title: isVi
      ? `Danh Mục ${NICHE_SLUGS.length} Ngành Nghề Video AI Tự Động — Sophia AI Factory`
      : `${NICHE_SLUGS.length} Automated AI Video Industry Niches — Sophia AI Factory`,
    answerFirstSummary: isVi
      ? `Sophia AI Factory vận hành 1-Key $10 FAL_KEY (failover WaveSpeed/Replicate, tùy chọn OpenRouter/Anthropic/ElevenLabs/HeyGen) trên Buồng Lái 4-Tab /video-studio với 12 ngôn ngữ người mua toàn cầu, Flow 9:16 Split-Screen 60/40, Hysteresis 8% Shorts Clipper & 3-in-1 Multi-Hook Matrix, <4KB Coupon-Lock Micro-Bridge (/api/track/[id]) và Phân Phối Viral 5-Gate cho ${NICHE_SLUGS.length} ngành nghề kinh doanh, khởi điểm từ ${TIER_CONFIGS.BASIC.priceDisplay} qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key.`
      : `Sophia AI Factory pairs 1-Key $10 FAL_KEY (WaveSpeed/Replicate failover, optional OpenRouter/Anthropic/ElevenLabs/HeyGen) with the 4-Tab /video-studio, 12 Global Native Video Buyer Languages, Flow 9:16 Split-Screen 60/40, Hysteresis 8% Shorts Clipper & 3-in-1 Multi-Hook Matrix, <4KB Coupon-Lock Micro-Bridge (/api/track/[id]), and 5-Gate Viral Distribution across ${NICHE_SLUGS.length} business verticals starting at ${TIER_CONFIGS.BASIC.priceDisplay} via Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key.`,
    lastVerifiedIso: VERIFIED_ISO_DATE,
    metrics: [
      { label: isVi ? 'Tổng số ngành nghề' : 'Total Supported Niches', value: `${NICHE_SLUGS.length}`, sourceNote: 'SSG Indexed' },
      { label: isVi ? 'Mạng lưới Affiliate tích hợp' : 'Integrated Affiliate Networks', value: `${AFFILIATE_NETWORKS_LIST.length}`, sourceNote: AFFILIATE_NETWORKS_LIST.slice(0, 4).join(', ') },
      { label: isVi ? 'Ngôn ngữ Video bản địa' : 'Native Video Languages', value: `${GLOBAL_VIDEO_LOCALES.length} Locales`, sourceNote: GLOBAL_VIDEO_LOCALES.join(', ') },
      { label: isVi ? 'Chi phí khởi điểm' : 'Starting Tier', value: TIER_CONFIGS.BASIC.priceDisplay, sourceNote: 'BASIC Tier · Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key' },
    ],
    comparisonRows: [
      { dimension: isVi ? 'Thiết lập kịch bản theo ngách' : 'Niche Script Engineering', sophiaValue: isVi ? `Tự động hóa cho ${NICHE_SLUGS.length} ngành` : `Pre-trained across ${NICHE_SLUGS.length} verticals`, legacyValue: isVi ? 'Viết prompt thủ công từng video' : 'Manual prompting per video', advantageMetric: '10x Faster' },
      { dimension: isVi ? 'Gắn link Affiliate & Tuân thủ' : 'Affiliate Link & Compliance', sophiaValue: isVi ? 'Tự động rút gọn /r/code & kiểm duyệt khu vực' : 'Auto /r/code shortlinks & jurisdiction gate', legacyValue: isVi ? 'Dễ vi phạm chính sách nền tảng' : 'High platform ban risk', advantageMetric: '100% Guarded' },
    ],
    faqs: [
      { question: isVi ? 'Sophia hỗ trợ bao nhiêu ngành nghề làm video AI?' : 'How many AI video niches does Sophia support?', answer: isVi ? `Hệ thống hỗ trợ chính thức ${NICHE_SLUGS.length} ngành nghề song ngữ Việt-Anh.` : `Sophia officially supports ${NICHE_SLUGS.length} bilingual VI/EN industry niches.` },
    ],
    telemetryProof: buildEeatTelemetryProof(),
  };
}

function buildNicheHowToSteps(isVi: boolean, label: string) {
  if (isVi) {
    return [
      { stepNumber: 1, name: 'Kết nối 1-Key $10 FAL_KEY trong Setup Wizard', text: 'Nhập khóa FAL_KEY (failover WaveSpeed/Replicate, tùy chọn OpenRouter/Anthropic/ElevenLabs/HeyGen).' },
      { stepNumber: 2, name: `Chọn ngách ${label} & ZAi Deal Radar v2`, text: 'Quét 6 hạ tầng Direct-Brand SaaS (Zero Intermediary Marketplaces, không cần Shopify), chọn 1 trong 12 ngôn ngữ bản địa và dựng video tại Buồng Lái 4-Tab /video-studio.' },
      { stepNumber: 3, name: 'Phân Phối Viral 5-Gate & Đối Soát $ Trực Tiếp', text: 'Xuất bản chuẩn AIGC lên YouTube/TikTok/IG Reels kèm <4KB Coupon-Lock Micro-Bridge (/api/track/[id]) và tự rút 100% hoa hồng trực tiếp tại portal hãng SaaS (0% phí sàn).' },
    ];
  }
  return [
    { stepNumber: 1, name: 'Connect 1-Key $10 FAL_KEY in Setup Wizard', text: 'Enter your unified FAL_KEY (WaveSpeed/Replicate failover, optional OpenRouter/Anthropic/ElevenLabs/HeyGen overrides).' },
    { stepNumber: 2, name: `Select ${label} Niche & ZAi Deal Radar v2`, text: 'Probe 6 Direct-Brand SaaS Infrastructures (Zero Intermediary Marketplaces, Zero Shopify Required), pick from 12 Native Buyer Languages, and produce inside 4-Tab /video-studio.' },
    { stepNumber: 3, name: '5-Gate Viral Distribution & Direct $ Reconciliation', text: 'Publish AIGC-compliant Shorts/Reels with the <4KB Coupon-Lock Micro-Bridge (/api/track/[id]) and self-withdraw 100% of affiliate commissions directly from SaaS brand portals (0% platform fee).' },
  ];
}

function buildNicheComparisonRows(isVi: boolean, label: string) {
  if (isVi) {
    return [
      { dimension: `Sản xuất video ${label}`, sophiaValue: 'Tự động từ từ khóa đến xuất bản đa kênh', legacyValue: 'Thuê đội ngũ quay dựng đắt đỏ', advantageMetric: '85% Cost Cut' },
      { dimension: 'Tối ưu hóa tìm kiếm AI (AEO/GEO)', sophiaValue: 'Tích hợp sẵn JSON-LD @graph & Markdown', legacyValue: 'Chỉ có giao diện HTML rời rạc', advantageMetric: 'LLM Ready' },
    ];
  }
  return [
    { dimension: `${label} Video Production`, sophiaValue: 'Autonomous keyword-to-publish pipeline', legacyValue: 'Expensive manual studio crew', advantageMetric: '85% Cost Cut' },
    { dimension: 'AI Answer Engine Optimization', sophiaValue: 'Built-in JSON-LD @graph & Markdown twin', legacyValue: 'Unstructured HTML only', advantageMetric: 'LLM Ready' },
  ];
}

export function buildSingleNichePayload(
  rawSlug: string,
  locale: AeoLocale,
): DualReadPagePayload {
  const isVi = locale === 'vi';
  const slug: NicheSlug = isKnownNicheSlug(rawSlug) ? rawSlug : 'saas';
  const labelObj = NICHE_LABELS[slug] ?? { en: rawSlug, vi: rawSlug };
  const label = isVi ? labelObj.vi : labelObj.en;

  return {
    pageKey: `ai-video-${slug}-${locale}`,
    surface: 'ai-video-niche',
    locale,
    nicheSlug: slug,
    canonicalUrl: `${SOPHIA_BASE_URL}/${locale}/ai-video/${slug}`,
    title: isVi
      ? `Tự Động Hóa Video AI Ngành ${label} — Sophia AI Factory`
      : `Automated AI Video Factory for ${label} — Sophia AI Factory`,
    answerFirstSummary: isVi
      ? `Giải pháp tạo video AI tự động ngành ${label} của Sophia AI Factory chạy trên 1-Key $10 FAL_KEY (failover WaveSpeed/Replicate), Buồng Lái 4-Tab /video-studio với 12 ngôn ngữ người mua toàn cầu, Flow 9:16 Split-Screen 60/40, Hysteresis 8% Shorts Clipper & 3-in-1 Multi-Hook Matrix, <4KB Coupon-Lock Micro-Bridge (/api/track/[id]) và Phân Phối Viral 5-Gate, giúp CEO vận hành kênh ${label} với chi phí BYOK gốc chỉ từ ${TIER_CONFIGS.BASIC.priceDisplay} qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key.`
      : `Sophia AI Factory's automated AI video solution for ${label} runs on 1-Key $10 FAL_KEY (WaveSpeed/Replicate failover), the 4-Tab /video-studio with 12 Global Native Video Buyer Languages, Flow 9:16 Split-Screen 60/40, Hysteresis 8% Shorts Clipper & 3-in-1 Multi-Hook Matrix, <4KB Coupon-Lock Micro-Bridge (/api/track/[id]), and 5-Gate Viral Distribution, enabling non-tech CEOs to scale ${label} channels from ${TIER_CONFIGS.BASIC.priceDisplay} via Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key.`,
    lastVerifiedIso: VERIFIED_ISO_DATE,
    metrics: [
      { label: isVi ? 'Ngành nghề mục tiêu' : 'Target Vertical', value: label, sourceNote: `Slug: ${slug}` },
      { label: isVi ? 'Thời gian dựng 1 video' : 'Render Turnaround', value: '2–5 min', sourceNote: 'Cloudflare + Inngest pipeline' },
      { label: isVi ? 'Số kênh tối đa (PREMIUM)' : 'Channels (PREMIUM)', value: `${TIER_CONFIGS.PREMIUM.limits.youtubeChannels}`, sourceNote: TIER_CONFIGS.PREMIUM.priceDisplay },
      { label: isVi ? 'Thanh toán quốc tế' : 'Global Payment Rail', value: 'Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key', sourceNote: 'Instant IPN activation' },
    ],
    comparisonRows: buildNicheComparisonRows(isVi, label),
    faqs: [
      { question: isVi ? `Làm sao để bắt đầu tạo video AI ngành ${label}?` : `How do I launch an AI video channel for ${label}?`, answer: isVi ? `Chỉ cần đăng ký gói (từ ${TIER_CONFIGS.BASIC.priceDisplay} đến VIP MASTER White-Label trọn đời), nhập khóa BYOK tại Setup Wizard và chọn ngách ${label} hoặc ra lệnh qua @Sophia_Bbot.` : `Select a tier (from ${TIER_CONFIGS.BASIC.priceDisplay} to VIP MASTER Lifetime White-Label Handover), enter your BYOK keys in the Setup Wizard, and launch a ${label} mission via dashboard or @Sophia_Bbot.` },
    ],
    howToSteps: buildNicheHowToSteps(isVi, label),
    telemetryProof: buildEeatTelemetryProof(),
  };
}
