/**
 * Canonical Ground-Truth Catalog for Sophia AI Factory AEO/GEO.
 * Reads directly from TIER_CONFIGS, NICHE_SLUGS, and GLOBAL_VIDEO_LOCALES so HTML, Markdown, and JSON-LD never drift.
 * Layer: seed/aeo
 */

import { TIER_CONFIGS } from '@/seed/config/tiers/tier-configs';
import { UNIFIED_TIERS } from '@/seed/config/tiers/unified-limits';
import { NON_VN_USDT_JURISDICTION_NOTICE } from '@/seed/config/legal-brand-firewall';
import { NICHE_SLUGS } from '@/seed/config/niche-list';
import { GLOBAL_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';
import type { Tier } from '@/seed/types';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { buildEeatTelemetryProof, DEFAULT_VERIFIED_ISO_DATE } from './eeat-telemetry-proof';
import type { AeoLocale, AgentDiscoveryManifest, DualReadPagePayload } from './aeo-types';

export { GLOBAL_VIDEO_LOCALES };
export const SOPHIA_BASE_URL = getDefaultPublicOrigin();
export const VERIFIED_ISO_DATE = DEFAULT_VERIFIED_ISO_DATE;

const GLOBAL_VIDEO_LOCALES_CSV = GLOBAL_VIDEO_LOCALES.join(', ');

export const AFFILIATE_NETWORKS_LIST = [
  'FirstPromoter (Direct SaaS)',
  'Rewardful (Direct SaaS)',
  'Tolt (Direct SaaS)',
  'PromoteKit (Direct SaaS)',
  'Direct SaaS Partner Portal',
  'Custom Direct SaaS Attribution',
] as const;

export const BYOK_PROVIDERS_LIST = [
  'fal.ai (1-Key Unified Primary)', 'WaveSpeed', 'Replicate',
  'OpenRouter', 'Anthropic', 'ElevenLabs', 'HeyGen', 'Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key',
] as const;

export function getVerifiedTierSummary(tier: Tier) {
  const cfg = TIER_CONFIGS[tier];
  const unified = UNIFIED_TIERS[tier];
  return {
    tier, name: cfg.name, priceUsd: cfg.price, priceDisplay: cfg.priceDisplay,
    monthlyMcu: unified.mcuMonthly, youtubeChannels: cfg.limits.youtubeChannels,
    videoTemplates: cfg.limits.videoTemplates, supportMonths: cfg.limits.supportMonths,
  };
}

export function getAllVerifiedTiersSummary() {
  return (['BASIC', 'PREMIUM', 'ENTERPRISE', 'MASTER'] as Tier[]).map(getVerifiedTierSummary);
}

export function buildAgentDiscoveryManifest(): AgentDiscoveryManifest {
  return {
    schemaVersion: '2027.1',
    name: 'Sophia AI Factory',
    canonicalUrl: SOPHIA_BASE_URL,
    description: 'Autonomous Multi-Tenant 1-Key $10 FAL_KEY BYOK Affiliate Video Factory (Zero Shopify Required): ZAi Global SaaS Deal Radar v2 (6 Direct-Brand SaaS Infrastructures, Zero Intermediary Marketplaces, Zero-Payout Direct $ Reconciliation with 0% platform fee) + ZAi Safety Shield v3 (95.5% deal-hunting protection ceiling, 2-hop www->app OAuth/cookie probe, Safari ITP 7-day cap, predatory ToS filter & 24/7 zai sentinel drift/lead-shaving guard), 4-Tab /video-studio (12 Native Buyer Languages, Flow 9:16 Split-Screen 60/40, Hysteresis 8% Shorts Clipper, 3-in-1 Multi-Hook Matrix & HyperFrames 60fps (Apache-2.0)), <4KB Coupon-Lock Micro-Bridge, 5-Gate Viral Distribution Engine, Programmatic Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md), /api/mcp (15-tool MCP 2025-03-26 JSON-RPC 2.0 bridge with Sovereign Ed25519 72h Lease, Threat/EPC Oracle, RFC 6962 Merkle Provenance Seal, 5-Pass VLM Visual QA Critic & Post-FFmpeg C2PA MP4 Signer), and VIP MASTER ZAi Marketing Kit Harness (28 CLI commands + 38 Dual Local/Cloud MCP tools: 23 zai-local stdio + 15 Sophia /api/mcp with Live VoC, Ad-Longevity Autopsy, Local Aha-Moment Screencast, Claude Code authoredCreativeOverrides Grade-A Director Passthrough & Exit-7 human approval) on Cloudflare Workers; Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key settles Sophia SaaS licenses while creators withdraw 100% of affiliate commissions directly from SaaS brand portals.',
    locales: ['vi', 'en'],
    openApiSpecUrl: `${SOPHIA_BASE_URL}/api/openapi.json`,
    indexNowUrl: `${SOPHIA_BASE_URL}/api/aeo/indexnow`,
    dualReadProtocol: {
      acceptHeader: 'text/markdown',
      markdownSuffix: '.md',
      llmsIndexUrl: `${SOPHIA_BASE_URL}/llms.txt`,
      llmsFullUrl: `${SOPHIA_BASE_URL}/llms-full.txt`,
    },
    billingRails: ['Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key'],
    byokProviders: [...BYOK_PROVIDERS_LIST],
    affiliateNetworks: [...AFFILIATE_NETWORKS_LIST],
    supportedNicheCount: NICHE_SLUGS.length,
    endpoints: [
      { path: '/llms.txt', method: 'GET', contentType: 'text/plain; charset=utf-8', description: 'llmstxt.org index of Sophia AI Factory architecture, tiers, and canonical docs', authRequired: false },
      { path: '/llms-full.txt', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Complete Wave-9/10/11 ground-truth documentation, tiers, and 51 niches', authRequired: false },
      { path: '/.well-known/agent.json', method: 'GET', contentType: 'application/json', description: 'Machine-readable agent capability manifest', authRequired: false },
      { path: '/api/openapi.json', method: 'GET', contentType: 'application/json', description: 'OpenAPI 3.1 public agent action schema', authRequired: false },
      { path: '/api/aeo/markdown', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Dual-Read Markdown projection for any public route', authRequired: false },
      { path: '/api/aeo/indexnow', method: 'GET', contentType: 'text/plain; charset=utf-8', description: 'Deterministic IndexNow key verification endpoint', authRequired: false },
      { path: '/api/mcp', method: 'GET', contentType: 'application/json', description: 'Public MCP 2025-03-26 capability metadata for Sophia Video, GEO, Sovereign Lease/Oracle, De-AI VLM QA, C2PA & Marketing Execution bridge (15 tools)', authRequired: false },
      { path: '/api/mcp', method: 'POST', contentType: 'application/json', description: 'Bearer <raas_api_key> authenticated MCP 2025-03-26 JSON-RPC 2.0 endpoint exposing 15 Sophia Video, GEO, Sovereign Lease/Oracle, De-AI VLM QA, C2PA & Marketing Execution tools', authRequired: true },
      { path: '/api/version', method: 'GET', contentType: 'application/json', description: 'Edge deployment SHA verification endpoint', authRequired: false },
      { path: '/[locale]/review/[slug]', method: 'GET', contentType: 'text/html; charset=utf-8', description: 'Programmatic GEO Direct-Brand SaaS review hub page (Zero Shopify, bilingual VI/EN)', authRequired: false },
      { path: '/[locale]/review/[slug]/md', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Dual-Read Markdown AI companion for Direct-Brand SaaS review pages', authRequired: false },
      { path: '/[locale]/compare/[slug]', method: 'GET', contentType: 'text/html; charset=utf-8', description: 'Programmatic GEO Direct-Brand SaaS head-to-head comparison hub page', authRequired: false },
      { path: '/[locale]/compare/[slug]/md', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Dual-Read Markdown AI companion for SaaS comparison pages', authRequired: false },
      { path: '/[locale]/best/[category]', method: 'GET', contentType: 'text/html; charset=utf-8', description: 'Programmatic GEO best-in-category Direct-Brand SaaS ranking hub page', authRequired: false },
      { path: '/[locale]/best/[category]/md', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Dual-Read Markdown AI companion for best-in-category SaaS rankings', authRequired: false },
      { path: '/[locale]/deals/[niche]', method: 'GET', contentType: 'text/html; charset=utf-8', description: 'Programmatic GEO Direct-Brand SaaS deals & recurring commission hub page', authRequired: false },
      { path: '/[locale]/deals/[niche]/md', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Dual-Read Markdown AI companion for niche SaaS deals pages', authRequired: false },
    ],
  };
}

export function buildCoreMetrics(isVi: boolean) {
  const { BASIC: basic, PREMIUM: premium, ENTERPRISE: enterprise } = TIER_CONFIGS;
  return [
    { label: isVi ? 'Gói khởi điểm (BASIC)' : 'Entry Tier (BASIC)', value: basic.priceDisplay, sourceNote: isVi ? 'Kịch bản AI & chiến dịch · dựng video từ Growth' : 'AI scripts & campaigns · video rendering on Growth+' },
    { label: isVi ? 'Gói khuyên dùng (PREMIUM / Growth)' : 'Recommended (PREMIUM / Growth)', value: premium.priceDisplay, sourceNote: isVi ? 'Bao gồm 4-Tab /video-studio & 5-Gate Viral Distribution' : 'Includes 4-Tab /video-studio & 5-Gate Viral Distribution' },
    { label: isVi ? 'Gói doanh nghiệp (ENTERPRISE)' : 'Enterprise Tier', value: enterprise.priceDisplay, sourceNote: `${enterprise.limits.youtubeChannels} workspace channels` },
    { label: isVi ? 'Gói trọn đời (VIP MASTER)' : 'Lifetime License (VIP MASTER)', value: isVi ? 'White-Label Trọn Đời (hoàn tiền 14 ngày)' : 'One-Time Lifetime White-Label Handover (14-day refund)', sourceNote: isVi ? 'Thanh toán một lần qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key' : 'One-time settlement via Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key' },
  ];
}

export function buildCoreComparisonRows(isVi: boolean) {
  if (isVi) {
    return [
      { dimension: '1-Key $10 FAL_KEY & Bậc Thang Vốn Auto-Tier', sophiaValue: '1 khóa FAL_KEY ($10 Pay-As-You-Go, tắt Auto-Topup, failover WaveSpeed/Replicate): $0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro + ngưỡng hòa vốn V_BE; Ma trận 3-in-1 Multi-Hook giảm thêm -38% đến -55% chi phí BYOK', legacyValue: 'Gói tháng HeyGen/TopView/ElevenLabs ($54+ nạp đầu) & $2.00+/video', advantageMetric: 'Tiết kiệm 75%–85%' },
      { dimension: 'Buồng Lái 4-Tab /[locale]/video-studio, HyperFrames 60fps & 12 Ngôn Ngữ', sophiaValue: `Tab 1: 8-Node Sun Tzu KOL + 12 ngôn ngữ người mua (${GLOBAL_VIDEO_LOCALES_CSV}) & Geo-Traffic Radar; Tab 2: Sophia Flow 9:16 Split-Screen 60/40 · 1.65x Live Demo · 1.85x Spring Zoom · 5 Top-10 Archetypes · HyperFrames 60fps (Apache-2.0); Tab 3: 16:9 → 9:16 Hysteresis 8% Anti-Jitter Shorts Clipper & 3-in-1 Multi-Hook Matrix; Tab 4: HeyGen Quick Studio tùy chọn`, legacyValue: 'Dựng thủ công từng tỷ lệ khung hình, chỉ 1 ngôn ngữ, lệch khung khi cắt dọc', advantageMetric: '4-Tab + 60fps' },
      { dimension: 'ZAi Deal Radar v2, Safety Shield v3 (95.5%) & Micro-Bridge <4KB', sophiaValue: '6 hạ tầng Direct-Brand SaaS (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Intermediary Marketplaces, Zero Shopify Required, Zero-Payout đối soát $ trực tiếp 0% phí sàn), ZAi Safety Shield v3 (trần bảo vệ 95.5%, dò 2-hop www->app OAuth/cookie, trần Safari ITP 7 ngày, lọc ToS bẫy & giám sát 24/7 zai sentinel chống drift/lead-shaving), Bear/Base/Bull EV, Brand Logos & D1 Dismiss/Undo; /api/track/[id] <4KB Coupon-Lock Micro-Bridge & tự hạ hạng Dead-Hook (>= 30 clicks / 0 sales)', legacyValue: 'Tìm kèo thủ công qua sàn trung gian giữ tiền, dễ mất hoa hồng do OAuth/ITP/lead-shaving, link nặng làm rơi chuyển đổi', advantageMetric: '95.5% Shield + <4KB' },
      { dimension: 'Phân Phối Viral 5-Gate, Dual-Read GEO Hub & Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key', sophiaValue: 'Tri-Modal Semantic SEO, Hook-First FTC #ad, TikTok post_info.is_aigc: true, YouTube containsSyntheticMedia: true, IG Reels share_to_feed: true & Zero-Raw-URL Save-Bait, 0–100 Readiness Gate, lịch 12-Locale Geo-Prime +32m/+64m, Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md); Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key chỉ thu phí bản quyền SaaS Sophia, creator tự rút 100% hoa hồng trực tiếp tại portal hãng SaaS', legacyValue: 'Đăng thô dễ bị bóp reach do thiếu nhãn AIGC, không có trang GEO Dual-Read cho AI crawler', advantageMetric: '5-Gate + GEO Hub' },
      { dimension: 'VIP MASTER ZAi Marketing Kit Harness & Cầu Nối /api/mcp', sophiaValue: 'ZAi Marketing Kit Harness (28 lệnh CLI + 38 công cụ Dual Local/Cloud MCP: 23 zai-local stdio + 15 Sophia /api/mcp, Ed25519 Sovereign Lease, Merkle Provenance Seal, 5-Pass VLM QA, Post-FFmpeg C2PA, Claude Code authoredCreativeOverrides Grade-A Director Passthrough & cổng duyệt người dùng Exit-7) kết hợp endpoint /api/mcp (MCP 2025-03-26 JSON-RPC 2.0, 15 công cụ Sophia Video, GEO, Sovereign Oracle, De-AI QA/C2PA & Marketing Execution)', legacyValue: 'Script rời rạc không chuẩn MCP, AI tự sinh copy thiếu kiểm soát đạo diễn và không có cổng duyệt người dùng', advantageMetric: '28 CLI + 38 MCP' },
    ];
  }
  return [
    { dimension: '1-Key $10 FAL_KEY & Auto-Tier Capital Ladder', sophiaValue: '1 single FAL_KEY ($10 Pay-As-You-Go, Auto-Topup OFF, WaveSpeed/Replicate multi-cloud failover): $0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro + V_BE break-even views; 3-in-1 Shared-Body Multi-Hook Matrix cuts BYOK cost by -38% to -55%', legacyValue: 'Monthly HeyGen/TopView/ElevenLabs subscriptions ($54+ upfront) & $2.00+/video', advantageMetric: '-75% to -85% Cost' },
    { dimension: '4-Tab /[locale]/video-studio, HyperFrames 60fps & 12 Buyer Languages', sophiaValue: `Tab 1: 8-Node Sun Tzu KOL Factory + 12 Global Native Video Buyer Languages (${GLOBAL_VIDEO_LOCALES_CSV}) & Geo-Traffic Radar; Tab 2: Sophia Flow 9:16 Split-Screen 60/40 · 1.65x Live Demo · 1.85x Spring Zoom · 5 Top-10 Global Conversion Archetypes · HyperFrames 60fps (Apache-2.0); Tab 3: 16:9 → 9:16 Hysteresis 8% Anti-Jitter Viral Shorts Auto-Clipper & 3-in-1 Multi-Hook Matrix; Tab 4: Optional HeyGen Quick Studio`, legacyValue: 'Manual single-language editing with jerky vertical recrops and zero hook reuse', advantageMetric: '4-Tab + 60fps' },
    { dimension: 'ZAi Deal Radar v2, Safety Shield v3 (95.5%) & <4KB Coupon-Lock Bridge', sophiaValue: '6 Direct-Brand SaaS Infrastructures (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Intermediary Marketplaces, Zero Shopify Required, Zero-Payout Direct $ Reconciliation at 0% platform fee), ZAi Safety Shield v3 (95.5% deal-hunting protection ceiling, 2-hop www->app OAuth/cookie probe, Safari ITP 7-day cap, predatory ToS filter & 24/7 zai sentinel drift/lead-shaving guard), Bear/Base/Bull EV, Brand Logos & workspace D1 Dismiss/Undo; <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]) & closed-loop >= 30 clicks / 0 sales Dead-Hook Auto-Demotion', legacyValue: 'Manual deal hunting on custodial marketplaces exposed to OAuth cookie drops, Safari ITP decay, and silent lead-shaving', advantageMetric: '95.5% Shield + <4KB' },
    { dimension: '5-Gate Viral Distribution, Dual-Read GEO Hub & Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key', sophiaValue: 'Tri-Modal Semantic SEO, Hook-First FTC #ad, TikTok post_info.is_aigc: true, YouTube containsSyntheticMedia: true, IG Reels share_to_feed: true & Zero-Raw-URL Save-Bait, 0–100 Readiness Gate, 12-Locale Geo-Prime +32m/+64m Stagger Scheduler, Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md); Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key settles Sophia SaaS licenses while creators self-withdraw 100% of affiliate commissions directly from SaaS brand portals', legacyValue: 'Unverified raw uploads throttled for missing AIGC flags and zero Dual-Read GEO surfaces for AI search', advantageMetric: '5-Gate + GEO Hub' },
    { dimension: 'VIP MASTER ZAi Marketing Kit Harness & /api/mcp 15-Tool Bridge', sophiaValue: 'ZAi Marketing Kit Harness (28 CLI commands + 38 Dual Local/Cloud MCP tools: 23 zai-local stdio + 15 Sophia /api/mcp, Ed25519 Sovereign Lease, Merkle Provenance Seal, 5-Pass VLM QA, Post-FFmpeg C2PA, Claude Code authoredCreativeOverrides Grade-A Director Passthrough & Exit-7 human approval) paired with /api/mcp (MCP 2025-03-26 JSON-RPC 2.0 endpoint exposing 15 Sophia Video, GEO, Sovereign Oracle, De-AI QA/C2PA & Marketing Execution tools)', legacyValue: 'Ad-hoc scripts without MCP interoperability, unguided AI copy, and zero human approval gates', advantageMetric: '28 CLI + 38 MCP' },
  ];
}

function buildCoreFaqs(isVi: boolean) {
  const { BASIC: basic, PREMIUM: premium, ENTERPRISE: enterprise } = TIER_CONFIGS;
  if (isVi) {
    return [
      { question: 'Sophia AI Factory hoạt động theo mô hình nào?', answer: `Khách hàng chỉ cần 1 khóa FAL_KEY ($10 Pay-As-You-Go, failover WaveSpeed/Replicate, tùy chọn OpenRouter/Anthropic/ElevenLabs/HeyGen) qua Setup Wizard và trả phí API trực tiếp cho nhà cung cấp (0% markup). Bậc thang Auto-Tier chạy từ $0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro kết hợp HyperFrames 60fps (Apache-2.0). Thanh toán gói bản quyền chỉ qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key. ${NON_VN_USDT_JURISDICTION_NOTICE.vi}` },
      { question: 'Có những gói cước nào?', answer: `BASIC (${basic.priceDisplay}), PREMIUM (${premium.priceDisplay}), ENTERPRISE (${enterprise.priceDisplay}), VIP MASTER (Bàn giao White-Label Trọn Đời — hoàn tiền 100% trong 14 ngày · 1-Key $10 FAL_KEY BYOK & 0% phí trung gian) — thanh toán duy nhất qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key. ${NON_VN_USDT_JURISDICTION_NOTICE.vi}` },
      { question: 'ZAi Safety Shield v3 (95.5%) và zai sentinel 24/7 bảo vệ hoa hồng như thế nào?', answer: 'ZAi Safety Shield v3 đạt trần bảo vệ săn kèo 95.5% nhờ kiểm thử 2-hop www->app OAuth/cookie, mô phỏng trần Safari ITP 7 ngày, lọc điều khoản ToS bất lợi và chạy zai sentinel 24/7 phát hiện drift/lead-shaving, đồng thời xuất bản Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md).' },
      { question: 'VIP MASTER ZAi Marketing Kit Harness và /api/mcp cung cấp gì cho AI agent?', answer: 'VIP MASTER bao gồm ZAi Marketing Kit Harness (28 lệnh CLI + 38 công cụ Dual Local/Cloud MCP: 23 zai-local stdio + 15 Sophia /api/mcp hỗ trợ Ed25519 Sovereign Lease, Merkle Provenance Seal, 5-Pass VLM QA, Post-FFmpeg C2PA, Claude Code authoredCreativeOverrides Grade-A Director Passthrough & cổng duyệt Exit-7) cùng cầu nối /api/mcp (MCP 2025-03-26 JSON-RPC 2.0, xác thực Bearer <raas_api_key>, 15 công cụ Sophia Video, GEO, Sovereign Oracle, De-AI QA/C2PA & Marketing Execution).' },
    ];
  }
  return [
    { question: 'How does Sophia AI Factory work?', answer: `Customers connect 1 single FAL_KEY ($10 Pay-As-You-Go, with WaveSpeed/Replicate multi-cloud failover and optional OpenRouter/Anthropic/ElevenLabs/HeyGen overrides) in the Setup Wizard and pay providers directly (0% markup). The Auto-Tier Capital Ladder scales from $0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro paired with HyperFrames 60fps (Apache-2.0). Platform subscriptions settle exclusively via Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key. ${NON_VN_USDT_JURISDICTION_NOTICE.en}` },
    { question: 'What pricing tiers are available?', answer: `BASIC (${basic.priceDisplay}), PREMIUM (${premium.priceDisplay}), ENTERPRISE (${enterprise.priceDisplay}), VIP MASTER (One-Time Lifetime White-Label Handover — 14-day full refund · 1-Key $10 FAL_KEY BYOK & 0% intermediary fees) — settled exclusively via Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key. ${NON_VN_USDT_JURISDICTION_NOTICE.en}` },
    { question: 'How do ZAi Safety Shield v3 (95.5%) and 24/7 zai sentinel protect commissions?', answer: 'ZAi Safety Shield v3 reaches a 95.5% deal-hunting protection ceiling via 2-hop www->app OAuth/cookie probing, Safari ITP 7-day cap modeling, predatory ToS filtering, and 24/7 zai sentinel drift/lead-shaving guards, paired with the Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md).' },
    { question: 'What do VIP MASTER ZAi Marketing Kit Harness and /api/mcp expose to AI agents?', answer: 'VIP MASTER includes the ZAi Marketing Kit Harness (28 CLI commands + 38 Dual Local/Cloud MCP tools: 23 zai-local stdio + 15 Sophia /api/mcp with Ed25519 Sovereign Lease, Merkle Provenance Seal, 5-Pass VLM QA, Post-FFmpeg C2PA, Claude Code authoredCreativeOverrides Grade-A Director Passthrough & Exit-7 human approval) plus the /api/mcp bridge (Bearer <raas_api_key> authenticated MCP 2025-03-26 JSON-RPC 2.0 endpoint exposing 15 Sophia Video, GEO, Sovereign Oracle, De-AI QA/C2PA & Marketing Execution tools).' },
  ];
}

function buildCoreHowToSteps(isVi: boolean) {
  if (isVi) {
    return [
      { stepNumber: 1, name: 'Kết nối 1-Key $10 FAL_KEY & Multi-Cloud Failover tại Setup Wizard', text: 'Nhập khóa FAL_KEY (khóa chính thống nhất) cùng tùy chọn failover WaveSpeed/Replicate và override OpenRouter, Anthropic, ElevenLabs, HeyGen (mã hóa AES-256-GCM, 0% markup, 0 byte media trên Sophia R2).' },
      { stepNumber: 2, name: 'Săn kèo ZAi Deal Radar v2 + Safety Shield v3 (95.5%) & Dựng Video 4-Tab /[locale]/video-studio', text: 'Quét 6 hạ tầng Direct-Brand SaaS (Zero Intermediary Marketplaces, Zero Shopify Required, Zero-Payout đối soát $ trực tiếp) qua ZAi Safety Shield v3 (95.5%, 2-hop www->app OAuth/cookie, Safari ITP 7 ngày, 24/7 zai sentinel) và Bear/Base/Bull EV (Brand Logos & D1 Dismiss/Undo), sau đó chạy 4-Tab /video-studio: Tab 1 (8-Node Sun Tzu KOL + 12 ngôn ngữ người mua & Geo-Traffic Radar), Tab 2 (Flow 9:16 Split-Screen 60/40 · 1.65x Live Demo · 1.85x Spring Zoom · 5 Top-10 Archetypes · HyperFrames 60fps), Tab 3 (16:9 → 9:16 Hysteresis 8% Shorts Clipper & 3-in-1 Multi-Hook Matrix -38% đến -55% BYOK), Tab 4 (HeyGen Quick Studio tùy chọn).' },
      { stepNumber: 3, name: 'Phân Phối Viral 5-Gate, Dual-Read GEO Hub, /api/mcp & VIP MASTER ZAi Marketing Kit', text: 'Vượt 0–100 Readiness Gate với Tri-Modal Semantic SEO, Hook-First FTC #ad, nhãn AIGC gốc (TikTok post_info.is_aigc: true, YouTube containsSyntheticMedia: true, IG Reels share_to_feed: true & Zero-Raw-URL Save-Bait), lên lịch 12-Locale Geo-Prime +32m/+64m, xuất bản Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md), điều hướng qua <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]), tự hạ hạng Dead-Hook (>= 30 clicks / 0 sales), và tự động hóa bằng /api/mcp (15 công cụ) cùng VIP MASTER ZAi Marketing Kit Harness (28 CLI + 38 MCP + Ed25519 Sovereign Lease + Merkle Provenance Seal + 5-Pass VLM QA + Post-FFmpeg C2PA + Claude Code authoredCreativeOverrides & Exit-7 human approval).' },
    ];
  }
  return [
    { stepNumber: 1, name: 'Connect 1-Key $10 FAL_KEY & Multi-Cloud Failover in Setup Wizard', text: 'Enter your unified primary FAL_KEY plus optional WaveSpeed/Replicate multi-cloud failover and OpenRouter, Anthropic, ElevenLabs, or HeyGen overrides (AES-256-GCM encrypted, 0% markup, 0 media bytes on Sophia R2).' },
    { stepNumber: 2, name: 'Score Deals in ZAi Radar v2 + Safety Shield v3 (95.5%) & Produce in 4-Tab /[locale]/video-studio', text: 'Probe 6 Direct-Brand SaaS Infrastructures (Zero Intermediary Marketplaces, Zero Shopify Required, Zero-Payout Direct $ Reconciliation) through ZAi Safety Shield v3 (95.5%, 2-hop www->app OAuth/cookie probe, Safari ITP 7-day cap, 24/7 zai sentinel) and churn/refund/cookie-mismatch Bear/Base/Bull EV (Brand Logos & workspace D1 Dismiss/Undo), then execute in 4-Tab /video-studio: Tab 1 (8-Node Sun Tzu KOL + 12 Native Video Buyer Languages & Geo-Traffic Radar), Tab 2 (Sophia Flow 9:16 Split-Screen 60/40 · 1.65x Live Demo · 1.85x Spring Zoom · 5 Top-10 Global Conversion Archetypes · HyperFrames 60fps), Tab 3 (16:9 → 9:16 Hysteresis 8% Viral Shorts Auto-Clipper & 3-in-1 Multi-Hook Matrix saving -38% to -55% BYOK), Tab 4 (Optional HeyGen Quick Studio).' },
    { stepNumber: 3, name: '5-Gate Viral Distribution, Dual-Read GEO Hub, /api/mcp & VIP MASTER ZAi Marketing Kit', text: 'Pass the 0–100 Readiness Gate with Tri-Modal Semantic SEO, Hook-First FTC #ad, native AIGC compliance (TikTok post_info.is_aigc: true, YouTube containsSyntheticMedia: true, IG Reels share_to_feed: true & Zero-Raw-URL Save-Bait), schedule via 12-Locale Geo-Prime +32m/+64m Stagger, publish to the Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md), route clicks through the <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]), auto-demote Dead Hooks (>= 30 clicks / 0 sales), and automate via /api/mcp (15 tools) and VIP MASTER ZAi Marketing Kit Harness (28 CLI + 38 MCP + Ed25519 Sovereign Lease + Merkle Provenance Seal + 5-Pass VLM QA + Post-FFmpeg C2PA + Claude Code authoredCreativeOverrides & Exit-7 human approval).' },
  ];
}

export function buildCorePagePayload(
  surface: 'home' | 'pricing' | 'guide' | 'affiliate' | 'status',
  locale: AeoLocale,
): DualReadPagePayload {
  const isVi = locale === 'vi';
  const { BASIC: basic } = TIER_CONFIGS;
  const pathSuffix = surface === 'home' ? '' : `/${surface}`;

  return {
    pageKey: `${surface}-${locale}`,
    surface,
    locale,
    canonicalUrl: `${SOPHIA_BASE_URL}/${locale}${pathSuffix}`,
    title: isVi
      ? `Sophia AI Factory — Nhà Máy Video AI & Affiliate Tự Động (${surface.toUpperCase()})`
      : `Sophia AI Factory — Autonomous BYOK AI Video & Affiliate Engine (${surface.toUpperCase()})`,
    answerFirstSummary: isVi
      ? `Sophia AI Factory vận hành vòng kín Zen Affiliate Intelligence (ZAi) Global SaaS Deal Radar v2 (6 hạ tầng Direct-Brand SaaS — Zero Intermediary Marketplaces, Zero Shopify Required, Zero-Payout đối soát $ trực tiếp 0% phí sàn, ZAi Safety Shield v3 với trần bảo vệ 95.5%, dò 2-hop www->app OAuth/cookie, trần Safari ITP 7 ngày, lọc ToS bẫy & giám sát 24/7 zai sentinel chống drift/lead-shaving, Bear/Base/Bull EV tính churn/refund/cookie-mismatch, Brand Logos & D1 Dismiss/Undo theo workspace, 6 bộ lọc Hard-Reject, cache D1 7 ngày $0.00 COGS; MASTER kèm Local CLI 127.0.0.1:4310) kết hợp 1-Key $10 FAL_KEY + Bậc Thang Vốn Auto-Tier ($0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro + V_BE, failover đa đám mây WaveSpeed/Replicate, Kling AI Avatar v2 / OmniHuman v2 / MiniMax Speech-02 Turbo, quang học 5400K, Veo 3.1, Microlink, WebCodecs 60fps & HyperFrames 60fps (Apache-2.0)) trên Buồng Lái 4-Tab /[locale]/video-studio: Tab 1 (8-Node Sun Tzu KOL Factory + 12 ngôn ngữ người mua ${GLOBAL_VIDEO_LOCALES_CSV} & Geo-Traffic Radar), Tab 2 (Sophia Flow 9:16 Split-Screen 60/40 · 1.65x Live Demo · 1.85x Spring Zoom · 5 Top-10 Global Conversion Archetypes), Tab 3 (16:9 → 9:16 Hysteresis 8% Anti-Jitter Viral Shorts Auto-Clipper & 3-in-1 Shared-Body Multi-Hook Matrix tiết kiệm -38% đến -55% BYOK), Tab 4 (HeyGen Quick Studio tùy chọn), gắn <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]) với tự hạ hạng Dead-Hook (>= 30 clicks / 0 sales), Động Cơ Phân Phối Viral 5-Gate (Tri-Modal Semantic SEO, Hook-First FTC #ad, TikTok post_info.is_aigc: true, YouTube containsSyntheticMedia: true, IG Reels share_to_feed: true & Zero-Raw-URL Save-Bait, 0–100 Readiness Gate, 12-Locale Geo-Prime +32m/+64m Stagger Scheduler), Programmatic Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md), cầu nối /api/mcp (MCP 2025-03-26 JSON-RPC 2.0 gồm 15 công cụ) và VIP MASTER ZAi Marketing Kit Harness (28 lệnh CLI + 38 công cụ Dual Local/Cloud MCP với Ed25519 Sovereign Lease, Merkle Provenance Seal, 5-Pass VLM QA, Post-FFmpeg C2PA, Claude Code authoredCreativeOverrides Grade-A Director Passthrough & Exit-7 human approval), trên ${AFFILIATE_NETWORKS_LIST.length} hạ tầng Direct-Brand SaaS; thanh toán bản quyền SaaS Sophia qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key với 4 gói từ ${basic.priceDisplay} đến VIP MASTER (Bàn giao White-Label Trọn Đời) trên ${NICHE_SLUGS.length} ngành nghề, còn 100% hoa hồng affiliate do creator tự rút trực tiếp từ portal hãng SaaS.`
      : `Sophia AI Factory operates a closed-loop Zen Affiliate Intelligence (ZAi) Global SaaS Deal Radar v2 (6 Direct-Brand SaaS Infrastructures — Zero Intermediary Marketplaces, Zero Shopify Required, Zero-Payout Direct $ Reconciliation at 0% platform fee, ZAi Safety Shield v3 with 95.5% deal-hunting protection ceiling, 2-hop www->app OAuth/cookie probe, Safari ITP 7-day cap, predatory ToS filter & 24/7 zai sentinel drift/lead-shaving guard, churn/refund/cookie-mismatch Bear/Base/Bull EV, Brand Logos & workspace D1 Dismiss/Undo, 6 Hard-Reject filters, 7-day D1 cache at $0.00 COGS; MASTER includes Local CLI at 127.0.0.1:4310) coupled with the 1-Key $10 FAL_KEY + Auto-Tier Capital Ladder ($0.00 Flow GPU Probe -> ~$0.28 4-Beat -> ~$0.65 Motion Pro + V_BE break-even views, WaveSpeed/Replicate multi-cloud failover, De-AI Commercial KOL Video Factory v2.0 with Kling AI Avatar v2, OmniHuman v2, MiniMax Speech-02 Turbo, 5400K Optics, Veo 3.1, Microlink, 60fps Browser WebCodecs & HyperFrames 60fps (Apache-2.0)) inside the 4-Tab Unified /[locale]/video-studio: Tab 1 (8-Node Sun Tzu KOL Factory + 12 Global Native Video Buyer Languages ${GLOBAL_VIDEO_LOCALES_CSV} & Geo-Traffic Radar), Tab 2 (Sophia Flow 9:16 Split-Screen 60/40 · 1.65x Live Demo · 1.85x Spring Zoom · 5 Top-10 Global Conversion Archetypes), Tab 3 (16:9 → 9:16 Hysteresis 8% Anti-Jitter Viral Shorts Auto-Clipper & 3-in-1 Shared-Body Multi-Hook Matrix saving -38% to -55% BYOK cost), Tab 4 (Optional HeyGen Quick Studio), wired to the <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]) with closed-loop >= 30 clicks / 0 sales Dead-Hook Auto-Demotion, the 5-Gate Multi-Platform Viral Distribution Engine (Tri-Modal Semantic SEO, Hook-First FTC #ad, TikTok post_info.is_aigc: true, YouTube containsSyntheticMedia: true, IG Reels share_to_feed: true & Zero-Raw-URL Save-Bait, 0–100 Readiness Gate, 12-Locale Geo-Prime +32m/+64m Stagger Scheduler), Programmatic Dual-Read GEO Hub (/[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md), /api/mcp (15-tool MCP 2025-03-26 JSON-RPC 2.0 bridge), and VIP MASTER ZAi Marketing Kit Harness (28 CLI commands + 38 Dual Local/Cloud MCP tools with Ed25519 Sovereign Lease, Merkle Provenance Seal, 5-Pass VLM QA, Post-FFmpeg C2PA, Claude Code authoredCreativeOverrides Grade-A Director Passthrough & Exit-7 human approval), across ${AFFILIATE_NETWORKS_LIST.length} Direct-Brand SaaS infrastructures; Sophia SaaS tier licenses settle via Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key across 4 tiers (${basic.priceDisplay} to VIP MASTER Lifetime White-Label Handover) and ${NICHE_SLUGS.length} industry niches, while creators self-withdraw 100% of affiliate commissions directly from SaaS brand portals.`,
    lastVerifiedIso: VERIFIED_ISO_DATE,
    metrics: buildCoreMetrics(isVi),
    comparisonRows: buildCoreComparisonRows(isVi),
    faqs: buildCoreFaqs(isVi),
    howToSteps: buildCoreHowToSteps(isVi),
    telemetryProof: buildEeatTelemetryProof(),
  };
}
