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
  affiliateNetworksCount: 10,
  publishingChannelsCount: 11,
  supportedNichesCount: 51,
} as const;

export const GUIDE_PIPELINE_STAGES: readonly PipelineStage[] = [
  {
    step: 1,
    name: { vi: 'Thiết Lập 4 Khóa BYOK & Ví Thanh Toán', en: '4-Key BYOK & Settlement Wallet Setup' },
    subtitle: { vi: 'OpenRouter + ElevenLabs + HeyGen + fal.ai (0% markup)', en: 'OpenRouter + ElevenLabs + HeyGen + fal.ai (0% markup)' },
    input: {
      vi: '4 khóa BYOK bắt buộc (OpenRouter, ElevenLabs + voice_id, HeyGen + avatar_id, fal.ai) & ví nhận USDT',
      en: '4 required BYOK keys (OpenRouter, ElevenLabs + voice_id, HeyGen + avatar_id, fal.ai) & USDT wallet',
    },
    engine: {
      vi: 'Mã hóa AES-256-GCM trên Cloudflare D1 + Circuit Breaker chống lỗi tự động',
      en: 'AES-256-GCM encryption on Cloudflare D1 + automatic Circuit Breaker protection',
    },
    output: {
      vi: 'Workspace sẵn sàng dựng Hybrid 12s/48s (~$0.45/video) hoặc Standard 60s (~$2.00/video)',
      en: 'Workspace ready for Hybrid 12s/48s (~$0.45/video) or Standard 60s (~$2.00/video) rendering',
    },
    sampleCommand: 'POST /api/setup-wizard/save-credentials',
    sampleResult: '{"ready":true,"requiredByokKeys":4,"hybridCostUsd":0.45,"circuitState":"CLOSED"}',
  },
  {
    step: 2,
    name: { vi: 'KOL Persona, GEO Hub /c/[slug] & Miếu Toán', en: 'KOL Persona, /c/[slug] GEO Hub & Unit Economics' },
    subtitle: { vi: 'Khóa ngách saas_global/crypto_global & cổng hoàn vốn 90 ngày', en: 'Lock saas_global/crypto_global niche & 90-day SaaS payback gate' },
    input: {
      vi: 'Tạo KOL Persona (/dashboard/personas), ghim 3 SaaS Anchor Stack & nhập thông số Offer tại Niche Studio',
      en: 'Create KOL Persona (/dashboard/personas), pin 3 SaaS Anchor Stack tools & enter offer economics',
    },
    engine: {
      vi: 'Miếu Toán kiểm định hoàn vốn 90 ngày SaaS + Xuất bản /c/[slug] & /c/[slug]/md cho AI Search',
      en: 'Miếu Toán validates 90-day SaaS payback + publishes /c/[slug] & /c/[slug]/md for AI Search',
    },
    output: {
      vi: 'KOL Toolkit Hub công khai kèm link Sub-ID /api/track/[id]?cid=... định danh chiến dịch',
      en: 'Public KOL Toolkit Hub with composite Sub-ID /api/track/[id]?cid=... tracking links',
    },
    sampleCommand: 'POST /api/niche-studio/launch {"niche":"saas_global","targetJurisdiction":"US"}',
    sampleResult: '{"paybackDays":42,"geoHub":"/c/kol-slug","trackingUrl":"/api/track/Ab12Cd34?cid=cmp_01"}',
  },
  {
    step: 3,
    name: { vi: 'Dựng Video 8-Node Hybrid & Hook Vault 80/20', en: '8-Node Hybrid Video & 80/20 Hook Vault' },
    subtitle: { vi: 'HeyGen Avatar + ElevenLabs + fal.ai Flux Schnell + Proof Cards 0% ảo giác', en: 'HeyGen Avatar + ElevenLabs + fal.ai Flux Schnell + 0% Hallucination Proof Cards' },
    input: {
      vi: 'Kịch bản đã qua cổng Miếu Toán + Proof Cards + tỷ lệ thử nghiệm 80% Chính / 20% Kỳ',
      en: 'Payback-verified script + deterministic Proof Cards + 80% Core / 20% Experimental Hook Vault',
    },
    engine: {
      vi: 'Inngest điều phối Cloud-to-Cloud qua FAL_KEY (v3.fal.media 7 ngày), HeyGen CDN & BYOS R2 — 0 byte MP4 lưu trên máy chủ Sophia',
      en: 'Inngest runs Cloud-to-Cloud via customer FAL_KEY (7-day v3.fal.media CDN), HeyGen CDN & optional BYOS R2 — 0 MP4 bytes stored on Sophia',
    },
    output: {
      vi: 'Link MP4 9:16 trực tiếp từ v3.fal.media hoặc R2 riêng (~$0.45) kèm phụ đề .vtt, tải trực tiếp hoặc tự động đăng ngay',
      en: 'Direct 9:16 MP4 URL on v3.fal.media or customer BYOS R2 (~$0.45) with .vtt captions ready for direct download or instant publish',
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
      vi: 'Khóa mã băm payload_sha256 + Geo-Compliance (saas_global toàn cầu; crypto_global US/EU/JP, chặn VN/SG/GLOBAL)',
      en: 'Locks payload_sha256 + Jurisdiction Guard (saas_global global; crypto_global US/EU/JP, blocks VN/SG/GLOBAL)',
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
    name: { vi: 'Đối Soát S2S 6+ Mạng & Cửu Biến 21 Ngày', en: 'Multi-Network S2S & 21-Day Trial Baking' },
    subtitle: { vi: 'PartnerStack, Rewardful, Dub, FirstPromoter, Tolt, Binance, Bybit (0% phí)', en: 'PartnerStack, Rewardful, Dub, FirstPromoter, Tolt, Binance, Bybit (0% fee)' },
    input: {
      vi: 'Khách nhấp /api/track/[id]?cid=... và đăng ký dùng thử / mua gói SaaS hoặc giao dịch Crypto',
      en: 'Audience clicks /api/track/[id]?cid=... and converts on SaaS recurring or Crypto network',
    },
    engine: {
      vi: 'Xác thực HMAC-SHA256 S2S + Cửu Biến giữ 21 ngày trial baking trước khi Stop-Loss hoặc Scale-Winner',
      en: 'HMAC-SHA256 S2S verification + 21-day SaaS trial-baking hold before Stop-Loss or Scale-Winner',
    },
    output: {
      vi: '100% hoa hồng thuộc về bạn (Domain B) + Báo cáo realtime & cảnh báo về @Sophia_Bbot',
      en: '100% commission credited to your workspace (Domain B) + realtime alerts via @Sophia_Bbot',
    },
    sampleCommand: 'POST /api/postback/rewardful (X-Rewardful-Signature: HMAC-SHA256)',
    sampleResult: '{"ok":true,"commissionCents":4500,"platformFeeCents":0,"trialBakingDays":21}',
  },
];
