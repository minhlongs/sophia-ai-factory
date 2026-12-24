/**
 * Solutions Catalog Data Partition — SaaS & B2B Software Solution
 * Layer: Seed (Configuration and static data, imports only seed)
 * @module seed/config/solutions/saas-solution
 */

import type { SolutionIndustry } from '@/seed/types/solutions-types';

export const SAAS_SOLUTION: SolutionIndustry = {
  slug: 'saas',
  nameEn: 'SaaS & B2B Software',
  nameVi: 'Phần Mềm SaaS & B2B',
  category: 'Technology',
  iconName: 'Laptop',
  heroHeadlineEn: '1-Key $10 FAL_KEY + ZAi Deal Radar: Ship 20/80 Chinese KOL SaaS Videos at ~$0.32–$0.38',
  heroHeadlineVi: '1 Khóa $10 FAL_KEY + ZAi Radar: Dựng Video KOL SaaS Hybrid 20/80 Chỉ ~$0.32–$0.38',
  heroSubheadlineEn: 'Zero $54–$120+/mo multi-wallet AI subscriptions: one $10 pay-as-you-go FAL_KEY ($0/mo, never expires) powers ZAi 4-state FirstPromoter Radar (140+ SaaS) -> 5s Kling Avatar v2 ($0.28) + 18s Real SaaS UI 3D Pan-Zoom ($0) + ProofCard ($0) (~28–30 videos/$10) -> Day-2 Hook Bandit & 10-Network HMAC S2S -> NOWPayments USDT.',
  heroSubheadlineVi: 'Bỏ $54–$120+/tháng thuê bao đa ví: 1 khóa $10 FAL_KEY ($0/tháng, không hết hạn) chạy ZAi Radar 140+ SaaS (FirstPromoter 4 trạng thái) -> 5s KOL Kling Avatar v2 ($0.28) + 18s UI SaaS 3D ($0) + ProofCard ($0) (~28–30 video/$10) -> Day-2 Bandit & S2S 10 mạng -> NOWPayments USDT.',
  painPoints: [
    {
      titleEn: '$54–$120+/mo Trapped Across 4–5 Expiring AI Subscriptions',
      titleVi: 'Kẹt $54–$120+/Tháng Tiền Đọng Trong 4–5 Ví Thuê Bao AI Rời Rạc',
      descEn: 'Traditional stacks force creators to pay monthly for HeyGen ($29–$49/mo), e-commerce video wrappers ($36–$50/mo), ElevenLabs ($22/mo), and OpenRouter ($10) even when credits expire unused.',
      descVi: 'Quy trình cũ ép bạn đóng thuê bao hàng tháng cho HeyGen ($29–$49/tháng), wrapper TMĐT ($36–$50/tháng), ElevenLabs ($22/tháng) và OpenRouter ($10) dù credit hết hạn mỗi tháng.',
    },
    {
      titleEn: '75%–85% Overpriced Uncanny Avatars Without Real SaaS UI Proof',
      titleVi: 'Đắt Gấp 4 Lần Vì Avatar Cứng Đơ, Thiếu Màn Hình UI SaaS Thật',
      descEn: 'Generic $1.50–$2.50+ talking-head wrappers never show live SaaS dashboards and waste budget on unverified offers with hidden 7-day cookies or clawbacks.',
      descVi: 'Wrapper avatar giá $1.50–$2.50+/video không có màn hình UI SaaS thật và dễ đốt ngân sách vào các kèo chưa xác thực cookie hay clawback.',
    },
    {
      titleEn: '14–30 Day Free-Trial Attribution Blind Spot',
      titleVi: 'Điểm Mù Đo Lường Trong 14–30 Ngày Dùng Thử SaaS',
      descEn: 'Waiting weeks for SaaS free trials to convert leaves creators guessing which video hook drives real clicks and recurring commissions.',
      descVi: 'Chờ 14–30 ngày bản dùng thử SaaS chốt đơn khiến bạn không biết Hook nào đang kéo click thật để nhân bản kịp thời.',
    },
  ],
  samplePromptTitleEn: '1-Key $10 FAL_KEY + ZAi 1-Click: 23s Hybrid 20/80 SaaS KOL Proof',
  samplePromptTitleVi: '1 Khóa $10 FAL_KEY + ZAi 1-Click: Video 23s KOL Hybrid 20/80 & UI SaaS 3D',
  samplePromptEn: 'Import a PRIORITY 90+ FirstPromoter SaaS deal from ZAi Radar, pass the $0.00 Miếu Toán 90-day payback gate, generate a 72-word Spoken UGC script with ElevenLabs-on-Fal 0ms / MiniMax Speech-02 ($0.06/1k chars), pair a 5s Kling Avatar v2 KOL hook ($0.28) with 18s Real SaaS UI 3D Spring Pan-Zoom ($0.00) + Edge ROI ProofCard ($0.00), and export 60fps MP4 ($0 GPU) with a 1-Click Pinned Comment & S2S shortlink.',
  samplePromptVi: 'Chọn deal SaaS FirstPromoter đạt PRIORITY 90+ từ ZAi Radar, qua cổng hoàn vốn 90 ngày Miếu Toán $0.00, tạo kịch bản Spoken UGC 72 từ cùng ElevenLabs-on-Fal 0ms / MiniMax Speech-02 ($0.06/1k ký tự), ghép 5s Hook KOL Kling Avatar v2 ($0.28) với 18s UI SaaS thật 3D Spring Pan-Zoom ($0.00) + ProofCard Edge ($0.00) và xuất 60fps MP4 ($0 GPU) kèm Pinned Comment & link S2S.',
  roiComparison: {
    traditionalAgencyCostMonthlyUsd: 3200,
    traditionalTurnaroundDays: 10,
    sophiaMonthlyUsd: 199,
    sophiaTurnaroundSeconds: 45,
    estimatedMonthlySavingsUsd: 3001,
    estimatedVideoOutputPerMonth: 60,
  },
  testimonial: {
    quoteEn: 'Adding Sophia-generated feature teasers to our product changelog doubled our monthly active trial starts.',
    quoteVi: 'Gắn video ngắn của Sophia vào trang cập nhật tính năng mới đã giúp lượng tài khoản dùng thử tăng gấp đôi.',
    author: 'Alexandre Roy',
    roleEn: 'Head of Growth',
    roleVi: 'Trưởng Phòng Tăng Trưởng',
    company: 'CloudFlow DB',
    metrics: '+114% trial signups from video changelogs',
  },
  faqs: [
    {
      questionEn: 'How does ZAi BYOK Deal Radar connect to Video Studio and S2S Attribution?',
      questionVi: 'ZAi BYOK Deal Radar kết nối với Video Studio và Sổ cái S2S như thế nào?',
      answerEn: 'A single $10 pay-as-you-go FAL_KEY ($0/mo AI subscriptions, never expires) powers the whole loop: ZAi fingerprints 140+ global SaaS domains (4-state FirstPromoter fpr.js, PartnerStack, Rewardful, Tolt, Dub) with SHA-256 digests and 6 Hard-Reject guards (7d Edge D1 cache at $0 markup), then 1-Click Launches into 20/80 Hybrid Chinese KOL videos (~$0.32–$0.38/video = ~28–30 videos/$10; ~$0.12–$0.19 Probe) using Kling Avatar v2 / OmniHuman v2 + MiniMax Speech-02 + 18s Real SaaS UI 3D Pan-Zoom, with Day-2 60/40 Hook Bandits and 10-network HMAC S2S payouts via NOWPayments USDT.',
      answerVi: 'Chỉ 1 khóa $10 FAL_KEY ($0/tháng thuê bao AI, không hết hạn) vận hành trọn vòng: ZAi quét 140+ tên miền SaaS toàn cầu (FirstPromoter 4 trạng thái fpr.js, PartnerStack, Rewardful, Tolt, Dub) với SHA-256 & 6 Hard-Reject (cache D1 7 ngày $0 phụ thu), đẩy 1 chạm sang Video KOL Trung Quốc Hybrid 20/80 (~$0.32–$0.38/video = ~28–30 video/$10; ~$0.12–$0.19 Probe) dùng Kling Avatar v2 / OmniHuman v2 + MiniMax Speech-02 + 18s UI SaaS 3D, kèm Day-2 60/40 Hook Bandit & đối soát HMAC S2S 10 mạng → NOWPayments USDT.',
    },
    {
      questionEn: 'Can Sophia capture our real web app UI or do we upload screen recordings?',
      questionVi: 'Sophia có tự quay giao diện web thật của ứng dụng không hay tôi cần tải video quay màn hình lên?',
      answerEn: 'Yes — Sophia includes Zero-Key Live SaaS UI Capture: it automatically extracts real <video> and <picture srcset> assets from your product URL, captures Retina Mobile 9:16 live screenshots with smooth 3D pan-zoom via Microlink, and also includes a built-in 10s Live Tab Recorder with a Screen-Studio spring cursor inside the 60fps WebCodecs Finisher.',
      answerVi: 'Có — Sophia tích hợp Zero-Key Live SaaS UI Capture: tự động trích xuất <video> và <picture srcset> thật từ URL sản phẩm, chụp màn hình Retina Mobile 9:16 kèm hiệu ứng 3D pan-zoom mượt qua Microlink, đồng thời hỗ trợ trình quay tab trực tiếp 10 giây với con trỏ lò xo chuẩn Screen-Studio ngay trong Master Finisher 60fps.',
    },
  ],
  keywordsEn: ['zai saas deal radar', 'byok saas affiliate video', 'firstpromoter s2s attribution', 'de-ai kol video studio', 'plg video strategy'],
  keywordsVi: ['zai saas deal radar', 'video affiliate saas byok', 'đối soát s2s firstpromoter', 'nhà máy video kol de-ai', 'tăng tỷ lệ dùng thử phần mềm'],
};
