/**
 * Bilingual Comparison, FAQ, and How-To Ground-Truth Copy for Sophia AI Factory AEO/GEO.
 * Consumes PUBLIC_PRODUCT_TRUTH so CLI/MCP counts and dual-track positioning never drift.
 * Layer: seed/aeo (zero upward imports).
 */

import { TIER_CONFIGS } from '@/seed/config/tiers/tier-configs';
import { NON_VN_USDT_JURISDICTION_NOTICE } from '@/seed/config/legal-brand-firewall';
import { PUBLIC_PRODUCT_TRUTH, formatDualMcpSummary } from '@/seed/config/public-product-truth';
import { GLOBAL_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';
import type { AeoComparisonRow, AeoFaqItem, AeoHowToStep } from './aeo-types';

const GLOBAL_VIDEO_LOCALES_CSV = GLOBAL_VIDEO_LOCALES.join(', ');
const { counts } = PUBLIC_PRODUCT_TRUTH;

export function buildCoreComparisonRows(isVi: boolean): AeoComparisonRow[] {
  const mcpSummary = formatDualMcpSummary(isVi ? 'vi' : 'en');
  if (isVi) {
    return [
      {
        dimension: '1-Key $10 FAL_KEY & Bậc Thang Vốn Auto-Tier',
        sophiaValue:
          '1 khóa FAL_KEY ($10 Pay-As-You-Go, tắt Auto-Topup, failover WaveSpeed/Replicate): $0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro + ngưỡng hòa vốn V_BE; Ma trận 3-in-1 Multi-Hook tiết kiệm thêm 38%–55% chi phí BYOK',
        legacyValue: 'Gói tháng HeyGen/TopView/ElevenLabs ($54+ nạp đầu) & $2.00+/video',
        advantageMetric: 'Tiết kiệm 75%–85%',
      },
      {
        dimension: `Buồng Lái 4-Tab /[locale]/video-studio, HyperFrames 60fps & ${counts.buyerVideoLocales} Ngôn Ngữ`,
        sophiaValue: `Tab 1: 8-Node Sun Tzu KOL + ${counts.buyerVideoLocales} ngôn ngữ người mua (${GLOBAL_VIDEO_LOCALES_CSV}) & Geo-Traffic Radar; Tab 2: Sophia Flow 9:16 Split-Screen 60/40 · 1.65x Live Demo · 1.85x Spring Zoom · HyperFrames 60fps (Apache-2.0); Tab 3: 16:9 → 9:16 Hysteresis 8% Anti-Jitter Shorts Clipper & 3-in-1 Multi-Hook Matrix; Tab 4: HeyGen Quick Studio tùy chọn`,
        legacyValue: 'Dựng thủ công từng tỷ lệ khung hình, chỉ 1 ngôn ngữ, lệch khung khi cắt dọc',
        advantageMetric: '4-Tab + 60fps',
      },
      {
        dimension: 'ZAi Deal Radar v2, Safety Shield v3 (95.5%) & Micro-Bridge <4KB',
        sophiaValue: `${counts.directBrandStacks} hạ tầng Direct-Brand SaaS (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không sàn trung gian, không cần Shopify, đối soát trực tiếp 0% phí nền tảng), ZAi Safety Shield v3 (trần bảo vệ 95.5%, dò 2-hop www->app OAuth/cookie, trần Safari ITP 7 ngày, lọc ToS bất lợi & giám sát 24/7 zai sentinel); /api/track/[id] <4KB Coupon-Lock Micro-Bridge & tự hạ hạng Dead-Hook (>= 30 clicks / 0 sales)`,
        legacyValue: 'Săn kèo thủ công qua sàn trung gian giữ tiền, dễ rơi hoa hồng do OAuth/ITP/lead-shaving',
        advantageMetric: '95.5% Shield + <4KB',
      },
      {
        dimension: 'Phân Phối Viral 5-Gate, Dual-Read GEO Hub & Apache-2.0 BYOC',
        sophiaValue:
          'Tri-Modal Semantic SEO, Hook-First FTC #ad, TikTok post_info.is_aigc: true, YouTube containsSyntheticMedia: true, IG Reels share_to_feed: true, 0–100 Readiness Gate, lịch 12-Locale Geo-Prime +32m/+64m, Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md); lõi Apache-2.0 BYOC miễn phí ($0 phí nền tảng) và creator tự rút 100% hoa hồng trực tiếp tại portal hãng SaaS',
        legacyValue: 'Đăng thô dễ bị bóp reach do thiếu nhãn AIGC, không có trang GEO Dual-Read cho AI crawler',
        advantageMetric: '5-Gate + GEO Hub',
      },
      {
        dimension: 'Turnkey ZAi MCP Key & Cầu Nối /api/mcp',
        sophiaValue: `${mcpSummary} kết hợp RemoteZAiMcpAdapter (zai_compile_viral_pack, fallback nội bộ 4500ms), Ed25519 Sovereign Lease, Merkle Provenance Seal, 5-Pass VLM QA, Post-FFmpeg C2PA, authoredCreativeOverrides & cổng duyệt Exit-7`,
        legacyValue: 'Script rời rạc không chuẩn MCP, thiếu kiểm soát đạo diễn và không có cổng duyệt người dùng',
        advantageMetric: `${counts.zaiCliTopCommands} CLI + ${counts.dualTotalMcpTools} MCP`,
      },
    ];
  }

  return [
    {
      dimension: '1-Key $10 FAL_KEY & Auto-Tier Capital Ladder',
      sophiaValue:
        '1 single FAL_KEY ($10 Pay-As-You-Go, Auto-Topup OFF, WaveSpeed/Replicate multi-cloud failover): $0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro + V_BE break-even views; 3-in-1 Shared-Body Multi-Hook Matrix cuts BYOK spend by 38%–55%',
      legacyValue: 'Monthly HeyGen/TopView/ElevenLabs subscriptions ($54+ upfront) & $2.00+/video',
      advantageMetric: '-75% to -85% Cost',
    },
    {
      dimension: `4-Tab /[locale]/video-studio, HyperFrames 60fps & ${counts.buyerVideoLocales} Buyer Languages`,
      sophiaValue: `Tab 1: 8-Node Sun Tzu KOL Factory + ${counts.buyerVideoLocales} Global Native Video Buyer Languages (${GLOBAL_VIDEO_LOCALES_CSV}) & Geo-Traffic Radar; Tab 2: Sophia Flow 9:16 Split-Screen 60/40 · 1.65x Live Demo · 1.85x Spring Zoom · HyperFrames 60fps (Apache-2.0); Tab 3: 16:9 → 9:16 Hysteresis 8% Anti-Jitter Shorts Auto-Clipper & 3-in-1 Multi-Hook Matrix; Tab 4: Optional HeyGen Quick Studio`,
      legacyValue: 'Manual single-language editing with jerky vertical recrops and zero hook reuse',
      advantageMetric: '4-Tab + 60fps',
    },
    {
      dimension: 'ZAi Deal Radar v2, Safety Shield v3 (95.5%) & <4KB Coupon-Lock Bridge',
      sophiaValue: `${counts.directBrandStacks} Direct-Brand SaaS Infrastructures (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — zero intermediary marketplaces, zero Shopify required, 0% platform fee direct reconciliation), ZAi Safety Shield v3 (95.5% protection ceiling, 2-hop www->app OAuth/cookie probe, Safari ITP 7-day cap, predatory ToS filter & 24/7 zai sentinel); <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]) & >= 30 clicks / 0 sales Dead-Hook Auto-Demotion`,
      legacyValue: 'Manual deal hunting on custodial marketplaces exposed to OAuth cookie drops, Safari ITP decay, and lead-shaving',
      advantageMetric: '95.5% Shield + <4KB',
    },
    {
      dimension: '5-Gate Viral Distribution, Dual-Read GEO Hub & Apache-2.0 BYOC',
      sophiaValue:
        'Tri-Modal Semantic SEO, Hook-First FTC #ad, TikTok post_info.is_aigc: true, YouTube containsSyntheticMedia: true, IG Reels share_to_feed: true, 0–100 Readiness Gate, 12-Locale Geo-Prime +32m/+64m Stagger Scheduler, Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md); core Apache-2.0 BYOC engine is free ($0 platform fee) while creators withdraw 100% of affiliate commissions directly from SaaS brand portals',
      legacyValue: 'Unverified raw uploads throttled for missing AIGC flags and zero Dual-Read GEO surfaces for AI search',
      advantageMetric: '5-Gate + GEO Hub',
    },
    {
      dimension: `Turnkey ZAi MCP Key & /api/mcp ${counts.sophiaCloudMcpTools}-Tool Bridge`,
      sophiaValue: `${mcpSummary} paired with RemoteZAiMcpAdapter (zai_compile_viral_pack, 4500ms local fallback), Ed25519 Sovereign Lease, Merkle Provenance Seal, 5-Pass VLM QA, Post-FFmpeg C2PA, authoredCreativeOverrides & Exit-7 human approval`,
      legacyValue: 'Ad-hoc scripts without MCP interoperability, unguided AI copy, and zero human approval gates',
      advantageMetric: `${counts.zaiCliTopCommands} CLI + ${counts.dualTotalMcpTools} MCP`,
    },
  ];
}

export function buildCoreFaqs(isVi: boolean): AeoFaqItem[] {
  const { BASIC: basic, PREMIUM: premium, ENTERPRISE: enterprise } = TIER_CONFIGS;
  const mcpSummary = formatDualMcpSummary(isVi ? 'vi' : 'en');
  if (isVi) {
    return [
      {
        question: 'Sophia AI Factory hoạt động theo mô hình nào?',
        answer: `Động cơ cốt lõi là mã nguồn mở Apache-2.0 BYOC miễn phí ($0 phí nền tảng, 0% markup API): bạn tự nạp 1 khóa FAL_KEY ($10 Pay-As-You-Go, failover WaveSpeed/Replicate, tùy chọn OpenRouter/Anthropic/ElevenLabs/HeyGen) qua Setup Wizard. Gói Bàn Giao Turnkey SOPs & ZAI_MCP_KEY được cung cấp theo hợp đồng B2B trực tiếp. ${NON_VN_USDT_JURISDICTION_NOTICE.vi}`,
      },
      {
        question: 'Mô hình Track 1 (Apache-2.0) và Track 2 (Turnkey) khác nhau thế nào?',
        answer: `Track 1 (Apache-2.0 BYOC) miễn phí tự host với BasicLocalStrategy, 4-Tab /video-studio, HyperFrames 60fps và ${counts.sophiaCloudMcpTools} công cụ /api/mcp. Track 2 (Turnkey Handover SOPs & ZAI_MCP_KEY, đối chiếu cấu hình nội bộ BASIC ${basic.priceDisplay} · PREMIUM ${premium.priceDisplay} · ENTERPRISE ${enterprise.priceDisplay} · VIP MASTER) bổ sung Private ZAi Workstation và được cấp theo hợp đồng bàn giao B2B trực tiếp. ${NON_VN_USDT_JURISDICTION_NOTICE.vi}`,
      },
      {
        question: 'ZAi Safety Shield v3 (95.5%) và zai sentinel 24/7 bảo vệ hoa hồng như thế nào?',
        answer:
          'ZAi Safety Shield v3 đạt trần bảo vệ 95.5% nhờ kiểm thử 2-hop www->app OAuth/cookie, mô phỏng trần Safari ITP 7 ngày, lọc điều khoản ToS bất lợi và chạy zai sentinel 24/7 phát hiện drift/lead-shaving, đồng thời xuất bản Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md).',
      },
      {
        question: 'Turnkey ZAi MCP Key và /api/mcp cung cấp gì cho AI agent?',
        answer: `Gói Turnkey mở khóa ${mcpSummary} (cấu hình ${counts.zaiCoreProfileMcpTools}-Core giảm >= 55% dung lượng ngữ cảnh, hỗ trợ Ed25519 Sovereign Lease, Merkle Provenance Seal, 5-Pass VLM QA, Post-FFmpeg C2PA, authoredCreativeOverrides & cổng duyệt Exit-7) kết hợp cầu nối /api/mcp (MCP 2025-03-26 JSON-RPC 2.0, xác thực Bearer <raas_api_key>).`,
      },
    ];
  }

  return [
    {
      question: 'How does Sophia AI Factory work?',
      answer: `The core engine is free Open-Source Apache-2.0 BYOC ($0 platform fee, 0% AI API markup): operators connect 1 single FAL_KEY ($10 Pay-As-You-Go, WaveSpeed/Replicate failover, optional OpenRouter/Anthropic/ElevenLabs/HeyGen) in the Setup Wizard. Optional Turnkey Handover SOPs & ZAI_MCP_KEY are provisioned via direct B2B handover contract. ${NON_VN_USDT_JURISDICTION_NOTICE.en}`,
    },
    {
      question: 'How do Track 1 (Apache-2.0 BYOC) and Track 2 (Turnkey) compare?',
      answer: `Track 1 (Apache-2.0 BYOC) is free to self-host with BasicLocalStrategy, 4-Tab /video-studio, HyperFrames 60fps, and ${counts.sophiaCloudMcpTools} /api/mcp tools. Track 2 (Turnkey Handover SOPs & ZAI_MCP_KEY; workspace tier limits map BASIC ${basic.priceDisplay}, PREMIUM ${premium.priceDisplay}, ENTERPRISE ${enterprise.priceDisplay}, and VIP MASTER) adds the Private ZAi Workstation under a direct B2B handover contract. ${NON_VN_USDT_JURISDICTION_NOTICE.en}`,
    },
    {
      question: 'How do ZAi Safety Shield v3 (95.5%) and 24/7 zai sentinel protect commissions?',
      answer:
        'ZAi Safety Shield v3 reaches a 95.5% deal-hunting protection ceiling via 2-hop www->app OAuth/cookie probing, Safari ITP 7-day cap modeling, predatory ToS filtering, and 24/7 zai sentinel drift/lead-shaving guards, paired with the Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md).',
    },
    {
      question: 'What do Turnkey ZAi MCP Key and /api/mcp expose to AI agents?',
      answer: `The Turnkey track unlocks ${mcpSummary} (${counts.zaiCoreProfileMcpTools}-Core progressive profile saving >= 55% context bytes, Ed25519 Sovereign Lease, Merkle Provenance Seal, 5-Pass VLM QA, Post-FFmpeg C2PA, authoredCreativeOverrides & Exit-7 human approval) paired with /api/mcp (Bearer <raas_api_key> authenticated MCP 2025-03-26 JSON-RPC 2.0).`,
    },
  ];
}

export function buildCoreHowToSteps(isVi: boolean): AeoHowToStep[] {
  const mcpSummary = formatDualMcpSummary(isVi ? 'vi' : 'en');
  if (isVi) {
    return [
      {
        stepNumber: 1,
        name: 'Tự host Apache-2.0 BYOC & Kết nối 1-Key $10 FAL_KEY tại Setup Wizard',
        text: 'Đặt SOPHIA_EDITION=apache2_oss, nhập khóa FAL_KEY (cùng tùy chọn WaveSpeed/Replicate và OpenRouter, Anthropic, ElevenLabs, HeyGen; mã hóa AES-256-GCM, 0% markup).',
      },
      {
        stepNumber: 2,
        name: 'Săn kèo Direct-Brand SaaS & Dựng Video trên 4-Tab /[locale]/video-studio',
        text: `Kiểm định ${counts.directBrandStacks} hạ tầng Direct-Brand SaaS qua ZAi Safety Shield v3 (95.5%, 2-hop www->app OAuth/cookie, Safari ITP 7 ngày, 24/7 zai sentinel), sau đó dựng video bằng 4-Tab /video-studio (${counts.buyerVideoLocales} ngôn ngữ người mua, HyperFrames 60fps & Ma trận 3-in-1 Multi-Hook giảm 38%–55% chi phí BYOK).`,
      },
      {
        stepNumber: 3,
        name: 'Phân Phối Viral 5-Gate, Dual-Read GEO Hub & Tùy Chọn ZAI_MCP_KEY',
        text: `Vượt 0–100 Readiness Gate với nhãn AIGC gốc, xuất bản Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md), điều hướng qua /api/track/[id] (<4KB), và tùy chọn nối ZAI_MCP_ENDPOINT + ZAI_MCP_KEY để mở khóa ${mcpSummary}.`,
      },
    ];
  }

  return [
    {
      stepNumber: 1,
      name: 'Self-Host Apache-2.0 BYOC & Connect 1-Key $10 FAL_KEY in Setup Wizard',
      text: 'Set SOPHIA_EDITION=apache2_oss and enter your unified FAL_KEY (plus optional WaveSpeed/Replicate failover and OpenRouter, Anthropic, ElevenLabs, or HeyGen overrides; AES-256-GCM encrypted, 0% markup).',
    },
    {
      stepNumber: 2,
      name: 'Score Direct-Brand SaaS Deals & Produce in 4-Tab /[locale]/video-studio',
      text: `Verify ${counts.directBrandStacks} Direct-Brand SaaS stacks with ZAi Safety Shield v3 (95.5% ceiling, 2-hop www->app OAuth/cookie probe, Safari ITP 7-day cap, 24/7 zai sentinel), then produce in 4-Tab /video-studio (${counts.buyerVideoLocales} buyer languages, HyperFrames 60fps & 3-in-1 Multi-Hook Matrix saving 38%–55% BYOK spend).`,
    },
    {
      stepNumber: 3,
      name: 'Distribute via 5-Gate Engine, Dual-Read GEO Hub & Optional ZAI_MCP_KEY',
      text: `Pass the 0–100 Readiness Gate with native AIGC flags, publish to the Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md), route clicks through /api/track/[id] (<4KB), and optionally wire ZAI_MCP_ENDPOINT + ZAI_MCP_KEY for ${mcpSummary}.`,
    },
  ];
}
