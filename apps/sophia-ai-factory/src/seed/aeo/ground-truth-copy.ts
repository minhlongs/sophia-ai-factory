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
        dimension: '4K 1-Long + 3-Short (~$2.17 BYOK) & 1-Key $10 FAL_KEY',
        sophiaValue:
          '1 khóa FAL_KEY ($10 Pay-As-You-Go, tắt Auto-Topup, failover WaveSpeed/Replicate): gói 4K UHD 1-Long (16:9 Corner-PiP) + 3-Short (9:16) chỉ ~$2.17 với 7-day $0.00 stem cache, 118 BPM speech-ducked BGM (-14 LUFS / -1.0 dBTP), Dual-Mode Captions & 4K macOS Bézier cursor',
        legacyValue: 'Gói tháng HeyGen/InVideo/ElevenLabs ($54–$120+/tháng) & $400+/gói thuê agency',
        advantageMetric: '~$2.17 / Gói 4K',
      },
      {
        dimension: `Buồng Lái 4-Tab /[locale]/video-studio, HyperFrames 60fps & /zai-play ICP Gate`,
        sophiaValue: `Tab 1: Global Marketing Playbook OS (/zai-play với NO_ICP_NO_VIDEO_GATE & CLAIM_VS_EVIDENCE_RECONCILIATION_GATE ở $0.00) + ${counts.buyerVideoLocales} ngôn ngữ (${GLOBAL_VIDEO_LOCALES_CSV}); Tab 2: 4K Corner-PiP + Split-Screen 60/40 · HyperFrames 60fps (Apache-2.0); Tab 3: 16:9 → 9:16 Hysteresis Clipper & 3-in-1 Multi-Hook Matrix; Tab 4: HeyGen Quick Studio tùy chọn`,
        legacyValue: 'Dựng thủ công từng tỷ lệ khung hình, không khóa ICP trước khi chi tiền, dễ lệch bằng chứng UI',
        advantageMetric: '/zai-play + 60fps',
      },
      {
        dimension: `ZAi Safety Shield v3 (95.5%), ${counts.verifiedDeepScanDeals} Kèo Direct-Brand & Micro-Bridge <4KB`,
        sophiaValue: `${counts.verifiedDeepScanDeals} kèo Direct-Brand SaaS trên ${counts.directBrandStacks} hạ tầng (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không sàn trung gian, không cần Shopify, 0% phí nền tảng), ZAi Safety Shield v3 (95.5%, 2-hop www->app OAuth/ITP 7 ngày, lọc ToS bất lợi & 24/7 zai sentinel); /api/track/[id] <4KB Coupon-Lock & Dead-Hook (>= 30 clicks / 0 sales)`,
        legacyValue: 'Săn kèo thủ công qua sàn trung gian giữ tiền, dễ rơi hoa hồng do OAuth/ITP/lead-shaving',
        advantageMetric: '95.5% · 347 Deals',
      },
      {
        dimension: 'Phân Phối Viral 5-Gate, Dual-Read GEO Hub & Pure-USD Partner Program',
        sophiaValue:
          'Tri-Modal Semantic SEO, Hook-First FTC #ad, TikTok is_aigc, YouTube containsSyntheticMedia, IG share_to_feed, 0–100 Readiness Gate, Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md); lõi Apache-2.0 BYOC miễn phí ($0) + Chương trình Đối tác Pure USD (30% Starter / 25% Growth / 20% Premium / $499.90 MASTER, cookie 90 ngày)',
        legacyValue: 'Đăng thô dễ bị bóp reach do thiếu nhãn AIGC, không có trang GEO Dual-Read cho AI crawler',
        advantageMetric: '5-Gate + 30% USD',
      },
      {
        dimension: '5-Layer ZAiKit Sovereign OS, 10Hz War-Room & Cầu Nối /api/mcp',
        sophiaValue: `${counts.zaikitManifestEntries} mục .claude (rules/hooks/4-tier agents @zai-kongming/@zai-suntzu/@zai-director/@zai-fixer/@zai-scout/skills) + Single-Screen Tmux 10Hz War-Room + ${mcpSummary} + RemoteZAiMcpAdapter (4500ms fallback), @zai-suntzu 1:1 Microscope QA, Post-FFmpeg C2PA & cổng duyệt Exit-7`,
        legacyValue: 'Script rời rạc không chuẩn MCP, thiếu kiểm định đa phương thức và không có cổng duyệt người dùng',
        advantageMetric: `${counts.zaikitManifestEntries} OS + ${counts.dualTotalMcpTools} MCP`,
      },
    ];
  }

  return [
    {
      dimension: '4K 1-Long + 3-Short (~$2.17 BYOK) & 1-Key $10 FAL_KEY',
      sophiaValue:
        '1 single FAL_KEY ($10 Pay-As-You-Go, Auto-Topup OFF, WaveSpeed/Replicate failover): 4K UHD 1-Long (16:9 Corner-PiP) + 3-Short (9:16) shared-spine pack for ~$2.17 with 7-day $0.00 stem cache, 118 BPM speech-ducked BGM (-14 LUFS / -1.0 dBTP), Dual-Mode Captions & 4K macOS Bézier cursor',
      legacyValue: 'Monthly HeyGen/InVideo/ElevenLabs plans ($54–$120+/mo) & $400+/pack agency retainers',
      advantageMetric: '~$2.17 / 4K Pack',
    },
    {
      dimension: `4-Tab /[locale]/video-studio, HyperFrames 60fps & /zai-play ICP Gate`,
      sophiaValue: `Tab 1: Global Marketing Playbook OS (/zai-play with NO_ICP_NO_VIDEO_GATE & CLAIM_VS_EVIDENCE_RECONCILIATION_GATE at $0.00) + ${counts.buyerVideoLocales} languages (${GLOBAL_VIDEO_LOCALES_CSV}); Tab 2: 4K Corner-PiP + Split-Screen 60/40 · HyperFrames 60fps (Apache-2.0); Tab 3: 16:9 → 9:16 Hysteresis Clipper & 3-in-1 Multi-Hook Matrix; Tab 4: Optional HeyGen Quick Studio`,
      legacyValue: 'Manual aspect-ratio editing with no ICP strategy gate and unverified live-UI claims',
      advantageMetric: '/zai-play + 60fps',
    },
    {
      dimension: `ZAi Safety Shield v3 (95.5%), ${counts.verifiedDeepScanDeals} Direct-Brand Deals & <4KB Bridge`,
      sophiaValue: `${counts.verifiedDeepScanDeals} deep-scanned Direct-Brand SaaS deals across ${counts.directBrandStacks} stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — zero intermediary marketplaces, zero Shopify required, 0% platform fee), ZAi Safety Shield v3 (95.5% ceiling, 2-hop www->app OAuth/Safari ITP 7d cap, predatory ToS filter & 24/7 zai sentinel); <4KB Edge Coupon-Lock (/api/track/[id]) & Dead-Hook Auto-Demotion`,
      legacyValue: 'Manual deal hunting on custodial marketplaces exposed to OAuth cookie drops, Safari ITP decay, and lead-shaving',
      advantageMetric: '95.5% · 347 Deals',
    },
    {
      dimension: '5-Gate Viral Distribution, Dual-Read GEO Hub & Pure-USD Partner Program',
      sophiaValue:
        'Tri-Modal Semantic SEO, Hook-First FTC #ad, TikTok is_aigc, YouTube containsSyntheticMedia, IG share_to_feed, 0–100 Readiness Gate, Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md); free Apache-2.0 BYOC core ($0) + Pure-USD Partner Program (30% Starter / 25% Growth / 20% Premium / $499.90 MASTER, 90-day cookie)',
      legacyValue: 'Unverified raw uploads throttled for missing AIGC flags and zero Dual-Read GEO surfaces for AI search',
      advantageMetric: '5-Gate + 30% USD',
    },
    {
      dimension: `5-Layer ZAiKit Sovereign OS, 10Hz War-Room & /api/mcp ${counts.sophiaCloudMcpTools}-Tool Bridge`,
      sophiaValue: `${counts.zaikitManifestEntries} .claude entries (rules/hooks/4-tier agents @zai-kongming/@zai-suntzu/@zai-director/@zai-fixer/@zai-scout/skills) + Single-Screen Tmux 10Hz War-Room + ${mcpSummary} + RemoteZAiMcpAdapter (4500ms fallback), isolated @zai-suntzu 1:1 Microscope QA, Post-FFmpeg C2PA & Exit-7 human approval`,
      legacyValue: 'Ad-hoc scripts without MCP interoperability, unguided AI copy, and zero multimodal QA gates',
      advantageMetric: `${counts.zaikitManifestEntries} OS + ${counts.dualTotalMcpTools} MCP`,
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
