/**
 * guide-prerender-scenarios-part3.ts
 * Pre-Render Scenario 5 (Pro Fleet: TRIAD-1 + BYOS R2 + Auto-Publish & S2S Postback).
 * Layer: seed/guide
 */

import type { GuidePrerenderScenario } from './guide-prerender-types';

export const GUIDE_PRERENDER_SCENARIOS_PART3: readonly GuidePrerenderScenario[] = [
  {
    id: 'scenario-5-fleet-triad-r2-s2s',
    stepNumber: '05',
    shortTab: {
      vi: '5. Đội Kênh Pro (TRIAD-1 + R2 + S2S)',
      en: '5. Pro Fleet (TRIAD-1 + R2 + S2S)',
    },
    badge: {
      vi: '3-Cloud Failover · BYOS R2 10 GB · Auto-Publish',
      en: '3-Cloud Failover · 10 GB BYOS R2 · Auto-Publish',
    },
    title: {
      vi: 'Tình huống 5 — Vận Hành Đội Kênh Pro (TRIAD-1 3 Đám Mây + Kho R2 Vĩnh Viễn + Auto-Publish & S2S Postback)',
      en: 'Scenario 5 — Pro Fleet Operations (TRIAD-1 3-Cloud Failover + Permanent R2 + Auto-Publish & S2S)',
    },
    profile: {
      vi: 'Bạn đã có video thắng và muốn vận hành tự động quy mô lớn không bao giờ gián đoạn render, lưu MP4 vĩnh viễn trên R2 riêng, tự đăng YouTube/11 kênh và đối soát hoa hồng S2S Direct-Brand $ trực tiếp (0% phí sàn, tự rút tại portal hãng SaaS).',
      en: 'You have winning offers and want resilient fleet automation: zero render downtime, permanent BYOS R2 archiving, automated multi-channel publishing, and Zero-Payout Direct-Brand $ S2S reconciliation (0% fee, self-withdraw on SaaS brand portals).',
    },
    costSummary: {
      vi: 'R2 10 GB & YouTube 10,000 quota/ngày: $0/tháng · 0% phí sàn Domain B · Zero-Payout Đối Soát $ Trực Tiếp',
      en: '10 GB R2 & YouTube 10,000 quota/day: $0/mo · 0% Domain B platform fee · Zero-Payout Direct $ Reconciliation',
    },
    prerequisites: [
      {
        item: {
          vi: 'Thêm khóa dự phòng WaveSpeedAI & Replicate cho TRIAD-1 Multi-Cloud Router (fal-ai → wavespeed → replicate)',
          en: 'Add optional WaveSpeedAI & Replicate backup keys for TRIAD-1 Multi-Cloud Router (fal-ai → wavespeed → replicate)',
        },
        status: 'optional',
        location: '/dashboard/settings?tab=apiKeys',
      },
      {
        item: {
          vi: 'Gắn Cloudflare R2 miễn phí 10 GB (BYOS) để lưu trữ vĩnh viễn thay vì link 7 ngày trên v3.fal.media',
          en: 'Connect free 10 GB Cloudflare R2 (BYOS) for permanent archiving beyond 7-day v3.fal.media links',
        },
        status: 'optional',
        location: '/dashboard/settings?tab=storage',
      },
      {
        item: {
          vi: 'Nối YouTube OAuth (10,000 quota/ngày = 6 Shorts/ngày) hoặc Social Relay 2 KB JSON (Postiz / Upload-Post / Custom Webhook)',
          en: 'Connect YouTube OAuth (10,000 quota/day = 6 Shorts/day) or 2 KB JSON Social Relay (Postiz / Upload-Post / Custom Webhook)',
        },
        status: 'required',
        location: '/dashboard/settings?tab=connections',
      },
    ],
    studioFields: [
      {
        fieldKey: 'privacyStatus',
        value: 'unlisted → public',
        note: {
          vi: 'Khi có kênh YouTube kết nối, executionPublishWorker tự đăng đúng quyền riêng tư đã chọn',
          en: 'With YouTube connected, executionPublishWorker auto-publishes with your chosen privacy status',
        },
      },
      {
        fieldKey: 'subId / Postback URL',
        value: '/api/postback/{network} (HMAC-SHA256)',
        note: {
          vi: '6 hạ tầng Direct-Brand SaaS: FirstPromoter (fp_sub), Rewardful (campaign), Tolt (tolt_id), PromoteKit (pk_sub), Direct/Custom (sub_id) — Zero-Payout đối soát $ trực tiếp',
          en: '6 Direct-Brand SaaS infrastructures: FirstPromoter (fp_sub), Rewardful (campaign), Tolt (tolt_id), PromoteKit (pk_sub), Direct/Custom (sub_id) — Zero-Payout Direct $ Reconciliation',
        },
      },
      {
        fieldKey: 'Billing & Reconciliation Rail',
        value: 'Domain A: NOWPayments USDT · Domain B: Direct-Brand $ (0% Fee)',
        note: {
          vi: 'NOWPayments USDT chỉ dùng thanh toán gói bản quyền SaaS Sophia; hoa hồng affiliate Domain B đối soát $ trực tiếp (0% phí sàn) và creator tự rút 100% tại portal hãng SaaS',
          en: 'NOWPayments USDT settles Sophia SaaS license tiers only; Domain B affiliate commissions reconcile directly in $ (0% platform fee) and creators self-withdraw 100% from SaaS brand portals',
        },
      },
    ],
    beTrace: [
      {
        vi: 'TRIAD-1 Router (unified-video-router.ts): Thử fal-ai (Kling Avatar v2 $0.0562/s → OmniHuman v2 $0.105/s) → gặp lỗi/rate-limit tự trượt sang wavespeed → cuối cùng replicate mà không mất đơn.',
        en: 'TRIAD-1 Router (unified-video-router.ts): Tries fal-ai (Kling Avatar v2 $0.0562/s → OmniHuman v2 $0.105/s) → fails over to wavespeed → then replicate with zero dropped runs.',
      },
      {
        vi: 'Auto-Publish: Đẩy YouTube Shorts kèm bình luận ghim /api/track/[id]?cid=... hoặc phát 2 KB JSON qua Social Relay tới 11 kênh.',
        en: 'Auto-Publish: Uploads YouTube Shorts with pinned /api/track/[id]?cid=... comment or fans out 2 KB JSON via Social Relay across 11 channels.',
      },
      {
        vi: 'S2S Attribution: Webhook /api/postback/{network} xác thực HMAC-SHA256, ghi sổ cái Domain B (CHECK platform_fee_cents = 0) và báo trực tiếp về @Sophia_Bbot.',
        en: 'S2S Attribution: /api/postback/{network} verifies HMAC-SHA256, credits Domain B ledger (CHECK platform_fee_cents = 0), and alerts @Sophia_Bbot.',
      },
    ],
    expectedOutput: {
      vi: 'Toàn bộ dây chuyền từ render dự phòng 3 đám mây, lưu trữ R2 vĩnh viễn, đăng đa kênh đến báo cáo đối soát hoa hồng S2S Direct-Brand $ vận hành tự động 24/7 (0% phí sàn; tự rút 100% tại portal hãng SaaS; NOWPayments USDT chỉ áp dụng cho gói bản quyền SaaS Sophia).',
      en: 'End-to-end 3-cloud resilient rendering, permanent R2 storage, automated multi-channel publishing, and Direct-Brand $ S2S reconciliation alerts run 24/7 (0% fee; self-withdraw 100% from SaaS brand portals; NOWPayments USDT applies only to Domain A SaaS licensing).',
    },
    ctas: [
      { label: { vi: 'Thêm khóa TRIAD-1', en: 'Add TRIAD-1 Keys' }, href: '/dashboard/settings?tab=apiKeys' },
      { label: { vi: 'Gắn Cloudflare R2', en: 'Connect Cloudflare R2' }, href: '/dashboard/settings?tab=storage' },
      { label: { vi: 'Nối YouTube & Relay', en: 'Connect YouTube & Relay' }, href: '/dashboard/settings?tab=connections' },
    ],
  },
];
