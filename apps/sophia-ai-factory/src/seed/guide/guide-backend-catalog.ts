/**
 * guide-backend-catalog.ts
 * Canonical bilingual catalog for the 5-stage visual pipeline and 8 backend pillars.
 * Layer: seed/guide
 */

import type { PipelineStage } from './guide-backend-pillars';

export const GUIDE_BACKEND_STATS = {
  apiRoutesCount: 350,
  inngestJobsCount: 132,
  d1MigrationsCount: 542,
  productionFilesCount: 7384,
  affiliateNetworksCount: 6,
  publishingChannelsCount: 11,
  supportedNichesCount: 51,
} as const;

export const GUIDE_PIPELINE_STAGES: readonly PipelineStage[] = [
  {
    step: 1,
    name: { vi: '1 Khóa FAL_KEY ($10) & Bản Quyền NOWPayments USDT', en: '1-Key $10 FAL_KEY & NOWPayments USDT License' },
    subtitle: { vi: '1 khóa fal.ai ($10, tắt Auto-Topup) mở trọn 8 Node + tùy chọn override (0% markup)', en: '1 fal.ai key ($10, Auto-Topup OFF) unlocks all 8 Nodes + optional overrides (0% markup)' },
    input: {
      vi: '1 khóa FAL_KEY duy nhất ($10 Pay-As-You-Go: openrouter/router LLM, ElevenLabs-trên-Fal & MiniMax Speech-02 Turbo $0.06/1k ký tự, KOL Kling AI Avatar v2 $0.0562/s & OmniHuman v2 $0.105/s, Flux Dev 5400K, Seedance Pro, Hailuo-02, Veo 3.1) + tùy chọn override OpenRouter/Anthropic, ElevenLabs, HeyGen (hoa hồng Domain B rút trực tiếp tại portal hãng SaaS)',
      en: '1 single FAL_KEY ($10 Pay-As-You-Go: openrouter/router LLM, ElevenLabs-on-Fal & MiniMax Speech-02 Turbo $0.06/1k chars, Kling AI Avatar v2 $0.0562/s & OmniHuman v2 $0.105/s, 5400K Flux Dev, Seedance Pro, Hailuo-02, Veo 3.1) + optional OpenRouter/Anthropic, ElevenLabs, HeyGen overrides (Domain B commissions withdrawn directly on SaaS brand portals)',
    },
    engine: {
      vi: 'Mã hóa AES-256-GCM trên Cloudflare D1 + Circuit Breaker + TRIAD-1 3-Cloud Failover (fal-ai: Kling Avatar v2 → OmniHuman v2 → wavespeed → replicate, Pure-Data Zero-COGS, 0 byte media trên Sophia R2)',
      en: 'AES-256-GCM encryption on Cloudflare D1 + Circuit Breaker + TRIAD-1 3-Cloud Failover (fal-ai: Kling Avatar v2 → OmniHuman v2 → wavespeed → replicate, Pure-Data Zero-COGS, 0 media bytes on Sophia R2)',
    },
    output: {
      vi: 'Workspace sẵn sàng dựng Probe (~$0.12–$0.19, ~55–75 video/$10), KOL Hybrid (~$0.32–$0.45, ~25–30 video/$10), Motion Pro (~$0.45–$0.68) hoặc Standard 60s (~$2.00/video) trong /video-studio',
      en: 'Workspace ready for Probe (~$0.12–$0.19, ~55–75 videos/$10), Chinese KOL Hybrid (~$0.32–$0.45, ~25–30 videos/$10), Motion Pro (~$0.45–$0.68), or Standard 60s (~$2.00/video) inside /video-studio',
    },
    sampleCommand: 'POST /api/setup-wizard/save-credentials',
    sampleResult: '{"ready":true,"mode":"onekey_fal_10usd","kolHybridCostUsd":0.38,"circuitState":"CLOSED"}',
  },
  {
    step: 2,
    name: { vi: 'KOL Persona, Kịch Bản UGC Khóa SHA-256 & Miếu Toán', en: 'KOL Persona, SHA-256 Locked UGC Script & Unit Economics' },
    subtitle: { vi: 'OpenRouter/Anthropic UGC khóa trước SHA-256, GEO Hub /c/[slug] & hoàn vốn 90 ngày', en: 'OpenRouter/Anthropic UGC locked before SHA-256, /c/[slug] GEO Hub & 90-day payback' },
    input: {
      vi: 'Chọn kèo SaaS PRIORITY (85–100) từ ZAi BYOK Deal Radar (hoặc dán URL chạy Live Probe 4 trạng thái fpr.js + cache D1 7 ngày) → 1-Click Nạp Kèo Vào /video-studio cùng KOL Persona (/dashboard/personas)',
      en: 'Select verified PRIORITY (85–100) SaaS deals from ZAi BYOK Deal Radar (or paste any URL for 4-state fpr.js Live Probe + 7-day D1 cache) → 1-Click Load into /video-studio with KOL Persona (/dashboard/personas)',
    },
    engine: {
      vi: 'Cổng hoàn vốn Miếu Toán 90 ngày ($0.00 chạy trước LLM/Microlink) + OpenRouter/Anthropic viết kịch bản Spoken-UGC 68–82 từ (Hook <=12 từ, 5.5s AbortController, cache 24h, khóa SHA-256) + Zero-Key Microlink Retina 9:16',
      en: '$0.00 deterministic 90-day Miếu Toán pre-gate (runs before paid LLM/Microlink) + OpenRouter/Anthropic 68–82 word Spoken-UGC script (<=12-word Hook, 5.5s AbortController, 24h cache, SHA-256 locked) + Zero-Key Microlink Retina 9:16',
    },
    output: {
      vi: 'KOL Toolkit Hub /c/[slug] & /c/[slug]/md kèm link Sub-ID /api/track/[id]?cid=... và gói kịch bản khóa mã băm sẵn sàng duyệt',
      en: 'Public KOL Toolkit Hub /c/[slug] & /c/[slug]/md with composite Sub-ID /api/track/[id]?cid=... and hash-locked UGC script ready for approval',
    },
    sampleCommand: 'POST /api/niche-studio/launch {"niche":"saas_global","targetJurisdiction":"US"}',
    sampleResult: '{"paybackDays":42,"geoHub":"/c/kol-slug","trackingUrl":"/api/track/Ab12Cd34?cid=cmp_01"}',
  },
  {
    step: 3,
    name: { vi: 'Sophia Flow & Cinema NLE (60fps GPU) + De-AI Master Finisher', en: 'Sophia Flow & Cinema NLE (60fps GPU) + De-AI Master Finisher' },
    subtitle: { vi: '5400K Daylight Flux Dev, Veo 3.1 Fast 4s I2V, -20 dB Pre-Ducked & WebCodecs 60fps', en: '5400K Daylight Flux Dev, 4s Veo 3.1 Fast I2V, -20 dB Pre-Ducked & 60fps WebCodecs' },
    input: {
      vi: 'Kịch bản UGC khóa SHA-256 + Single-KOL Ingredients + giọng ElevenLabs khớp giới tính (wordTimings 0ms) + Auto SaaS <video> Demo Harvester / Microlink Retina 9:16 UI + Hook Vault 80/20',
      en: 'SHA-256 locked UGC script + Single-KOL Ingredients + gender-matched ElevenLabs voice (0ms wordTimings) + Auto SaaS <video> Demo Harvester / Microlink Retina 9:16 UI + 80/20 Hook Vault',
    },
    engine: {
      vi: 'Sophia Flow & Cinema NLE tối ưu Node-trong-Node + FAL-RTK Duration/Audio-Tax Guard (Veo 3.1 4.01..4.8s→4s, 6.01..6.5s→6s, Kling <=7.5s→5s, generate_audio: false, bgm: false, SHA-256 dedup; -60% đến -85% chi phí BYOK: 1 khóa FAL_KEY chạy KOL Trung Quốc Kling AI Avatar v2 $0.0562/s → failover OmniHuman v2 $0.105/s + MiniMax Speech-02 Turbo $0.06/1k ký tự + ElevenLabs wordTimings 0ms) điều phối 5400K Daylight iPhone Flux Dev, Veo 3.1 Fast 4s I2V, bộ tứ Cinema HD + Pure-TS -20 dB Pre-Ducked + WebCodecs 60fps tại /video-studio, xuất CapCut/JianYing & FCPXML 1.10',
      en: 'Sophia Flow & Cinema NLE applies Node-in-Node + FAL-RTK Duration/Audio-Tax Guard (Veo 3.1 4.01..4.8s→4s, 6.01..6.5s→6s, Kling <=7.5s→5s, generate_audio: false, bgm: false, SHA-256 dedup; -60% to -85% BYOK cost: 1 FAL_KEY runs Chinese KOL Kling AI Avatar v2 $0.0562/s → OmniHuman v2 $0.105/s failover + MiniMax Speech-02 Turbo $0.06/1k chars + 0ms ElevenLabs wordTimings) orchestrating 5400K Daylight iPhone Flux Dev, 4s Veo 3.1 Fast I2V, HD Cinema Quartet + Pure-TS -20 dB Pre-Ducked + 1-Click 60fps WebCodecs in /video-studio, exporting CapCut/JianYing & FCPXML 1.10',
    },
    output: {
      vi: 'Link MP4 9:16 trực tiếp (v3.fal.media 7 ngày hoặc BYOS R2; Probe ~$0.12–$0.19, KOL Hybrid ~$0.32–$0.45 / Motion Pro ~$0.45–$0.68) kèm phụ đề Karaoke 0ms .vtt, master 60fps WebCodecs, PinnedCommentCopyCard & gói CapCut/JianYing + FCPXML 1.10',
      en: 'Direct 9:16 MP4 URL (7-day v3.fal.media or BYOS R2; Probe ~$0.12–$0.19, KOL Hybrid ~$0.32–$0.45 / Motion Pro ~$0.45–$0.68) with 0ms Karaoke .vtt captions, 60fps WebCodecs master, PinnedCommentCopyCard & CapCut/JianYing + FCPXML 1.10 export',
    },
    sampleCommand: 'POST /api/v1/video/autonomous {"mode":"hybrid_12_48","niche":"saas_global"}',
    sampleResult: '{"status":"COMPLETED","durationSec":60,"unitCostUsd":0.45,"hallucination":0}',
  },
  {
    step: 4,
    name: { vi: 'Cổng Duyệt CEO (SHA-256) & Auto-Publish', en: 'CEO SHA-256 Gate & Auto-Publish' },
    subtitle: { vi: 'Duyệt 1 chạm Web/@Sophia_Bbot & lọc pháp lý theo thị trường mục tiêu', en: '1-tap Web/@Sophia_Bbot approval & Target Jurisdiction compliance' },
    input: {
      vi: 'Video hoàn chỉnh + Caption gắn link /api/track/[id]?cid=... + Thị trường mục tiêu',
      en: 'Rendered Video + Affiliate Caption + Target Audience Jurisdiction (US, EU, JP)',
    },
    engine: {
      vi: 'Khóa mã băm payload_sha256 + Geo-Compliance (saas_global toàn cầu; crypto_global US/EU/JP, chặn VN/SG/GLOBAL) + D1-Native Durable Execution (POST /api/campaign-approvals/tick mỗi 5s trên opc_durable_workflows)',
      en: 'Locks payload_sha256 + Jurisdiction Guard (saas_global global; crypto_global US/EU/JP, blocks VN/SG/GLOBAL) + D1-Native Durable Execution (POST /api/campaign-approvals/tick every 5s on opc_durable_workflows)',
    },
    output: {
      vi: 'Tự động đăng YouTube Shorts & phân phối đa kênh kèm bình luận ghim link affiliate',
      en: 'Auto-published to YouTube Shorts & multi-channel queue with pinned affiliate link',
    },
    sampleCommand: 'POST /api/publish/approve {"approvalId":"apr_99","payloadSha256":"8f4e..."}',
    sampleResult: '{"verified":true,"compliance":"FTC_CFTC_INJECTED","publishedChannels":11}',
  },
  {
    step: 5,
    name: { vi: 'Đối Soát S2S Direct-Brand $ Trực Tiếp & Cửu Biến 21 Ngày', en: 'Direct-Brand S2S $ Reconciliation & 21-Day Trial Baking' },
    subtitle: { vi: 'FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom (Zero-Payout · 0% phí)', en: 'FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom (Zero-Payout · 0% fee)' },
    input: {
      vi: 'Khách nhấp /api/track/[id]?cid=... và đăng ký dùng thử / mua gói SaaS hoặc giao dịch Crypto',
      en: 'Audience clicks /api/track/[id]?cid=... and converts on SaaS recurring or Crypto network',
    },
    engine: {
      vi: 'Xác thực HMAC-SHA256 S2S + 2-Stage Day-2 Early Click-Signal 60/40 Hook Bandit + Cửu Biến giữ 21 ngày trial baking trước khi Stop-Loss hoặc Scale-Winner',
      en: 'HMAC-SHA256 S2S verification + 2-Stage Day-2 Early Click-Signal 60/40 Hook Bandit + 21-day SaaS trial-baking hold before Stop-Loss or Scale-Winner',
    },
    output: {
      vi: '100% hoa hồng thuộc về bạn (Domain B) + Báo cáo realtime & cảnh báo về @Sophia_Bbot',
      en: '100% commission credited to your workspace (Domain B) + realtime alerts via @Sophia_Bbot',
    },
    sampleCommand: 'POST /api/postback/rewardful (X-Rewardful-Signature: HMAC-SHA256)',
    sampleResult: '{"ok":true,"commissionCents":4500,"platformFeeCents":0,"trialBakingDays":21}',
  },
];
