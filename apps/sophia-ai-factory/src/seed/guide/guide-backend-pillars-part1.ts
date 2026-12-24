/**
 * guide-backend-pillars-part1.ts
 * Pillars 1 to 4: BYOK, Hybrid Video, Affiliate Dual-Domain, CEO Governance.
 * Layer: seed/guide
 */

import type { BackendPillar } from './guide-backend-pillars';

export const GUIDE_BACKEND_PILLARS_PART1: readonly BackendPillar[] = [
  {
    id: 'byok-keys',
    number: 1,
    icon: '🔑',
    badge: 'BYOK 0% Markup',
    title: {
      vi: 'Quản Trị Khóa & Danh Tính (BYOK)',
      en: 'BYOK & Identity Management',
    },
    tag: {
      vi: '8+ Nhà cung cấp AI',
      en: '8+ AI Providers',
    },
    description: {
      vi: 'Khách hàng tự nhập chìa khóa API qua Setup Wizard một lần duy nhất. Nền tảng không bao giờ lưu trữ khóa dạng thô hay đội giá token qua credit trung gian.',
      en: 'Customers enter their own API keys via Setup Wizard once. The platform never stores plaintext keys or marks up token prices via intermediate credits.',
    },
    capabilities: [
      { vi: 'Chế độ 1 Khóa FAL_KEY ($10 Pay-As-You-Go, tắt Auto-Topup — tiết kiệm 82% vốn nạp vs gói tháng HeyGen/TopView/ElevenLabs): tự mở LLM (openrouter/router), ElevenLabs-trên-Fal & MiniMax Speech-02 Turbo ($0.06/1k ký tự), KOL Kling AI Avatar v2 ($0.0562/s) & OmniHuman v2 ($0.105/s), Flux Dev 5400K, Seedance Pro, Hailuo-02, Veo 3.1 + tùy chọn override OpenRouter/Anthropic, ElevenLabs v3, HeyGen Avatar IV, BYOS R2 10 GB miễn phí', en: '1-Key $10 FAL_KEY Mode (Pay-As-You-Go, Auto-Topup OFF — saves 82% upfront deposit vs monthly HeyGen/TopView/ElevenLabs): unlocks LLM (openrouter/router), ElevenLabs-on-Fal & MiniMax Speech-02 Turbo ($0.06/1k chars), Kling AI Avatar v2 ($0.0562/s) & OmniHuman v2 ($0.105/s), 5400K Flux Dev, Seedance Pro, Hailuo-02, Veo 3.1 + optional OpenRouter/Anthropic, ElevenLabs v3, HeyGen Avatar IV overrides & free 10 GB BYOS R2' },
      { vi: 'Kiến trúc Pure-Data Control Plane: Sophia chỉ lưu dữ liệu văn bản/JSON (~3 KB/run trên D1), 0 byte media tích trữ trên Sophia R2, không đội giá lưu trữ MP3/MP4', en: 'Pure-Data Control Plane: Sophia stores only relational text/JSON (~3 KB/run in D1), 0 media bytes retained on Sophia R2, never marking up customer MP3/MP4 files' },
      { vi: 'Mã hóa AES-256-GCM cấp trường trên Cloudflare D1 + Circuit Breaker + định tuyến dự phòng 3 đám mây TRIAD-1 (fal-ai → wavespeed → replicate) tự động chuyển mạch khi provider báo AUTH_FAILURE, FAL_INSUFFICIENT_BALANCE hoặc RATE_LIMIT', en: 'Field-level AES-256-GCM encryption on Cloudflare D1 + Circuit Breaker + TRIAD-1 3-Cloud Failover (fal-ai → wavespeed → replicate) switching automatically on AUTH_FAILURE, FAL_INSUFFICIENT_BALANCE, or RATE_LIMIT' },
    ],
    representativeRoutes: [
      '/api/setup-wizard/save-credentials',
      '/api/setup-wizard/validate-key',
      '/api/user/byok',
      '/api/admin/circuit-breaker/reset',
    ],
    representativeJobs: [
      'token-refresh-cron.ts',
      'key-rotation-reencrypt.ts',
    ],
    safetyPillar: {
      vi: 'Chống rò rỉ khóa: Không có khóa nào lộ ra log hay client-side bundle.',
      en: 'Key Leak Prevention: Zero keys exposed to logs or client-side bundles.',
    },
  },
  {
    id: 'hybrid-video',
    number: 2,
    icon: '🎬',
    badge: '60fps GPU NLE',
    title: {
      vi: 'Sophia Flow & Cinema NLE (60fps GPU)',
      en: 'Sophia Flow & Cinema NLE (60fps GPU)',
    },
    tag: {
      vi: '51 Ngành Nghề • Single-KOL & Cinema',
      en: '51 Niches • Single-KOL & Cinema',
    },
    description: {
      vi: 'Buồng lái /video-studio 3 Tab kết hợp De-AI Commercial KOL v2.0: kịch bản UGC khóa SHA-256, 5400K Daylight iPhone Flux Dev + Veo 3.1 Fast 4s I2V, Single-KOL Ingredients (Seedance / Hailuo-02 / Vidu / Kling), Zero-Key Microlink Real SaaS UI 9:16, nhạc nền -20 dB Pre-Ducked 30fps và hoàn thiện 1 chạm AutoCommercialFinisherCard WebCodecs 60fps.',
      en: 'Unified 3-Tab /video-studio cockpit powering De-AI Commercial KOL v2.0: SHA-256 locked UGC scripts, 5400K Daylight iPhone Flux Dev + 4s Veo 3.1 Fast I2V, Single-KOL Ingredients (Seedance / Hailuo-02 / Vidu / Kling), Zero-Key Microlink Retina 9:16 Real SaaS UI, -20 dB Pre-Ducked 30fps soundscape, and 1-Click AutoCommercialFinisherCard 60fps Browser WebCodecs.',
    },
    capabilities: [
      { vi: 'Node-trong-Node + FAL-RTK Duration/Audio-Tax Guard (Veo 3.1 4.01..4.8s→4s, 6.01..6.5s→6s, Kling <=7.5s→5s, generate_audio: false, bgm: false, SHA-256 dedup; -60% đến -85% chi phí BYOK): 1-Key KOL Trung Quốc Kling AI Avatar v2 ($0.0562/s → auto-failover OmniHuman v2 $0.105/s) + Single-KOL Ingredients Continuity khớp giới tính (ElevenLabs wordTimings 0ms & MiniMax Speech-02 Turbo $0.06/1k ký tự), Probe ~$0.12–$0.19, KOL Hybrid ~$0.32–$0.45 (~25–30 video/$10) và Motion Pro ~$0.45–$0.68', en: 'Node-in-Node + FAL-RTK Duration/Audio-Tax Guard (Veo 3.1 4.01..4.8s→4s, 6.01..6.5s→6s, Kling <=7.5s→5s, generate_audio: false, bgm: false, SHA-256 dedup; -60% to -85% BYOK cost): 1-Key Chinese KOL Kling AI Avatar v2 ($0.0562/s → OmniHuman v2 $0.105/s auto-failover) + Single-KOL Ingredients Continuity with gender-matched voice (0ms ElevenLabs wordTimings & MiniMax Speech-02 Turbo $0.06/1k chars), Probe ~$0.12–$0.19, KOL Hybrid ~$0.32–$0.45 (~25–30 videos/$10), and Motion Pro ~$0.45–$0.68' },
      { vi: 'Auto SaaS <video> Demo Harvester + Zero-Key Microlink Retina Mobile 9:16 Real SaaS UI Harvester (+<picture srcset> & tùy chọn ScreenshotOne) + 10s Live Tab Recorder & Proof Cards 0% ảo giác', en: 'Auto SaaS <video> Demo Harvester + Zero-Key Microlink Retina Mobile 9:16 Real SaaS UI Harvester (+<picture srcset> & optional ScreenshotOne) + 10s Live Tab Recorder & 0% hallucination Proof Cards' },
      { vi: 'Pure-TS -20 dB Pre-Ducked Studio Soundscape (30fps) + 1 chạm AutoCommercialFinisherCard Browser GPU WebCodecs MP4 60fps tại /video-studio, xuất CapCut/JianYing & FCPXML 1.10 cùng Day-2 60/40 Hook Bandit & PinnedCommentCopyCard', en: 'Pure-TS -20 dB Pre-Ducked Studio Soundscape (30fps) + 1-Click AutoCommercialFinisherCard 60fps Browser GPU WebCodecs MP4 in /video-studio, CapCut/JianYing & FCPXML 1.10 export alongside Day-2 60/40 Hook Bandit & PinnedCommentCopyCard' },
    ],
    representativeRoutes: [
      '/api/v1/video/autonomous',
      '/api/videos',
      '/api/video-templates',
      '/api/voice/clone',
    ],
    representativeJobs: [
      'autonomous-video-pipeline-job.ts',
      'video-splittest-evaluation-job.ts',
      'thumbnail-ab-selector.ts',
    ],
    safetyPillar: {
      vi: '0% Hallucination: Biểu đồ tài chính và tỷ lệ phần trăm được kết xuất bằng mã nguồn SVG thật.',
      en: '0% Hallucination: Financial charts and percentages rendered via raw deterministic SVG.',
    },
  },
  {
    id: 'affiliate-dual-domain',
    number: 3,
    icon: '💰',
    badge: '100% Thuộc Về Bạn',
    title: {
      vi: 'Cỗ Máy Affiliate 10 Mạng & Domain B',
      en: '10-Network Affiliate & Domain B Engine',
    },
    tag: {
      vi: '0% Phí Nền Tảng (Domain B)',
      en: '0% Platform Fee (Domain B)',
    },
    description: {
      vi: 'Tích hợp Zen Affiliate Intelligence (ZAi) Multi-Tenant BYOK SaaS Deal Radar (20+ kèo PRIORITY 85–100, Live Probe fpr.js 4 trạng thái, Bear/Base/Bull EV, 6 bộ lọc Hard-Reject, cache D1 7 ngày $0.00 COGS, 1-Click nạp /video-studio) trên 6 hạ tầng Direct-Brand SaaS (không qua sàn trung gian, không cần Shopify) với Zero-Payout Đối Soát $ Trực Tiếp Domain B (0% phí sàn, 100% hoa hồng tự rút tại portal hãng SaaS).',
      en: 'Combines Zen Affiliate Intelligence (ZAi) Multi-Tenant BYOK SaaS Deal Radar (20+ PRIORITY 85–100 deals, 4-state fpr.js Live Probe, Bear/Base/Bull EV, 6 Hard-Reject filters, 7-day D1 cache at $0.00 COGS, 1-Click /video-studio prefill) across 6 Direct-Brand SaaS infrastructures (Zero Intermediary Marketplaces, Zero Shopify Required) with Zero-Payout Direct $ Reconciliation on Domain B (0% platform fee, 100% self-withdrawn from SaaS brand portals).',
    },
    capabilities: [
      { vi: 'ZAi Multi-Tenant BYOK Deal Radar (6 hạ tầng Direct-Brand SaaS: FirstPromoter fpr.js 4 trạng thái, Rewardful, Tolt, PromoteKit, Direct, Custom — ZAI-POL-001 chặn cứng sàn trung gian) + MASTER Local-First ZAi Workstation CLI (127.0.0.1:4310, SQLite WAL 140+ SaaS)', en: 'ZAi Multi-Tenant BYOK Deal Radar (6 Direct-Brand SaaS infrastructures: 4-state FirstPromoter fpr.js, Rewardful, Tolt, PromoteKit, Direct, Custom — ZAI-POL-001 hard-rejects intermediary marketplaces) + MASTER Local-First ZAi Workstation CLI (127.0.0.1:4310, SQLite WAL 140+ SaaS)' },
      { vi: 'Trang công khai KOL Toolkit Hub /c/[slug] & /c/[slug]/md (Anchor Stack 3 công cụ) + Sub-ID /api/track/[id]?cid=... + PinnedCommentCopyCard 1 chạm', en: 'Public KOL Toolkit Hub /c/[slug] & /c/[slug]/md (3-tool Anchor Stack) + composite Sub-ID /api/track/[id]?cid=... + 1-Click PinnedCommentCopyCard' },
      { vi: 'Ràng buộc CHECK (platform_fee_cents = 0) cho Domain B + Day-2 Early Click-Signal 60/40 Hook Bandit + Cửu Biến giữ 21 ngày trial baking trước khi Stop-Loss', en: 'CHECK (platform_fee_cents = 0) on Domain B + Day-2 Early Click-Signal 60/40 Hook Bandit + 21-day SaaS trial-baking hold before Stop-Loss' },
    ],
    representativeRoutes: [
      '/api/track/[id]?cid=...',
      '/api/postback/[network] (Canonical)',
      '/c/[slug] & /c/[slug]/md',
      '/api/r/[code]',
    ],
    representativeJobs: [
      'auto-discover-affiliates.ts',
      'conversion-to-ledger.ts',
      'affiliate-nightly-risk.ts',
    ],
    safetyPillar: {
      vi: 'Bảo vệ nguồn thu: Sổ cái bất biến Event Sourcing, không bao giờ trừ chiết khấu trên Domain B.',
      en: 'Revenue Protection: Immutable Event Sourcing ledger, zero platform deduction on Domain B.',
    },
  },
  {
    id: 'ceo-governance',
    number: 4,
    icon: '🛡️',
    badge: 'Mã Băm Bất Biến',
    title: {
      vi: 'Cổng Phê Duyệt Giám Đốc (CEO Governance)',
      en: 'CEO Approval Governance Gate',
    },
    tag: {
      vi: 'Khóa SHA-256 Chống Sửa Trộm',
      en: 'Tamper-Proof SHA-256 Lock',
    },
    description: {
      vi: 'Mọi chiến dịch tự động trước khi xuất bản hoặc tạo link tiếp thị đều phải qua Cổng duyệt của CEO với chữ ký mã băm SHA-256 bất biến trên toàn bộ nội dung.',
      en: 'Every autonomous campaign must pass the CEO Governance Gate with a tamper-proof SHA-256 payload hash before publishing or link creation.',
    },
    capabilities: [
      { vi: 'Khóa chặt payload_sha256; từ chối xuất bản ngay lập tức nếu nội dung bị thay đổi sau khi duyệt', en: 'Locks payload_sha256; instantly rejects publishing if content drifts after approval' },
      { vi: 'Cơ chế tự động hủy chiến dịch quá hạn (Approval Timeout Cron) để bảo vệ ngân sách', en: 'Automated timeout reaper (Approval Timeout Cron) to guard operational budgets' },
      { vi: 'Nhật ký kiểm toán Audit Ledger không thể xóa sửa lưu vết thời gian và người phê duyệt', en: 'Append-only Audit Ledger preserving timestamp and approver identity' },
    ],
    representativeRoutes: [
      '/api/approvals',
      '/api/approvals/[id]',
      '/api/campaign-approvals/tick',
      '/api/publish/approve',
      '/api/audit',
    ],
    representativeJobs: [
      'agent-approval-gate.ts',
      'approval-timeout-cron.ts',
      'agent-rollback-cron.ts',
    ],
    safetyPillar: {
      vi: 'An toàn thương hiệu: Đảm bảo không có video hay liên kết nào ra mắt mà không có sự đồng thuận của CEO.',
      en: 'Brand Safety: Guarantees zero unverified videos or links reach live distribution channels.',
    },
  },
];
