/**
 * guide-backend-pillars-part2.ts
 * Pillars 5 to 8: Geo-Compliance, 11-Channel Publishing, Telegram Ops, MCU Economics.
 * Layer: seed/guide
 */

import type { BackendPillar } from './guide-backend-pillars';

export const GUIDE_BACKEND_PILLARS_PART2: readonly BackendPillar[] = [
  {
    id: 'geo-compliance',
    number: 5,
    icon: '⚖️',
    badge: 'Fail-Closed An Toàn',
    title: {
      vi: 'Tuân Thủ Pháp Lý & Geo-Fencing',
      en: 'Compliance & Geo-Fencing Engine',
    },
    tag: {
      vi: 'Bảo Vệ Tài Khoản Đa Quốc Gia',
      en: 'Multi-Jurisdiction Account Shield',
    },
    description: {
      vi: 'Hệ thống tự động điều chỉnh theo luật pháp quốc tế của từng quốc gia tiếp cận để bảo vệ kênh truyền thông và doanh nghiệp khỏi nguy cơ vi phạm pháp luật.',
      en: 'The engine dynamically complies with international regulations to protect creator channels and businesses from regulatory strikes.',
    },
    capabilities: [
      { vi: 'saas_global mở toàn cầu (tự gắn nhãn FTC); crypto_global chỉ mở cho thị trường mục tiêu US, EU, JP', en: 'saas_global allowed globally (auto FTC); crypto_global restricted to assessed markets US, EU, JP' },
      { vi: 'Chặn cứng fail-closed cho crypto_global khi targetJurisdiction là VN (NĐ 52/2024/NĐ-CP), SG (MAS PSN08) hoặc GLOBAL', en: 'Fail-closed hard block for crypto_global on VN (Decree 52/2024/NĐ-CP), SG (MAS PSN08), or GLOBAL' },
      { vi: 'Tự động chèn công bố tài trợ bắt buộc: FTC + CFTC 4.41 (US), MiCA Art. 7/53 (EU), FSA (JP) & chặn tuyên bố cam kết lợi nhuận', en: 'Mandatory disclosures: FTC + CFTC 4.41 (US), MiCA Art. 7/53 (EU), FSA (JP) & prohibited financial claim guard' },
    ],
    representativeRoutes: [
      '/api/v1/settings/geo',
      '/api/violations',
      '/api/provenance',
    ],
    representativeJobs: [
      'affiliate-nightly-risk.ts',
      'culture-injector-job.ts',
    ],
    safetyPillar: {
      vi: 'Triết lý Fail-Closed: Bất kỳ quốc gia hay liên kết nào chưa xác minh rủi ro đều bị chặn mặc định.',
      en: 'Fail-Closed Philosophy: Any unassessed jurisdiction or offer is blocked by default.',
    },
  },
  {
    id: 'omnichannel-publish',
    number: 6,
    icon: '📡',
    badge: '11 Nền Tảng Đồng Thời',
    title: {
      vi: 'Phân Phối Đa Nền Tảng 11 Kênh',
      en: '11-Channel Omnichannel Publishing',
    },
    tag: {
      vi: 'Tự Động Lên Lịch Đa Nền Tảng',
      en: 'Automated Multi-Platform Scheduling',
    },
    description: {
      vi: 'Một cú nhấp chuột hoặc một lệnh Telegram để phân phối video đồng loạt lên toàn bộ các mạng xã hội video ngắn và mạng xã hội lớn nhất thế giới.',
      en: 'A single click or Telegram command publishes videos simultaneously across all major global short-form video and social networks.',
    },
    capabilities: [
      { vi: 'Phân phối Zero-Bandwidth qua Social Relay BYOK (Upload-Post, Late, Postiz, Custom Webhook n8n/Make): chỉ gửi JSON 2 KB chứa link MP4 CDN tới 11 nền tảng', en: 'Zero-Bandwidth Social Relay BYOK (Upload-Post, Late, Postiz, Custom Webhook n8n/Make): sends a 2 KB video URL reference JSON across 11 platforms' },
      { vi: 'Hỗ trợ Google YouTube OAuth App riêng (10.000 quota miễn phí/ngày = 6 Shorts/ngày, không bị giới hạn dùng chung) kèm bình luận ghim affiliate', en: 'Personal BYOK Google YouTube OAuth App (10,000 free quota units/day = 6 Shorts/day, zero shared throttling) with pinned affiliate links' },
      { vi: 'Hàng đợi xuất bản tự phục hồi với D1-Native Durable Workflow (POST /api/campaign-approvals/tick mỗi 5s trên opc_durable_workflows, 20s/tick, không cần quyền admin) + giữ state = "rendered" (publish_skipped_no_channel) khi chưa nối kênh + chữ ký X-Sophia-Signature HMAC', en: 'Self-healing publishing queue powered by D1-Native Durable Workflows (POST /api/campaign-approvals/tick every 5s on opc_durable_workflows, 20s/tick, zero admin role) + keeps state = "rendered" (publish_skipped_no_channel) when no channel is linked + X-Sophia-Signature HMAC webhooks' },
    ],
    representativeRoutes: [
      '/api/publish/schedule',
      '/api/publish/queue',
      '/api/publish/channels',
      '/api/v1/videos/[id]/distribute',
    ],
    representativeJobs: [
      'social-direct-publish-job.ts',
      'fleet-stagger-publish-job.ts',
      'distribution-fanout.ts',
    ],
    safetyPillar: {
      vi: 'Phân tán tần suất: Giữ khoảng cách giữa các lần đăng để không bị các nền tảng đánh dấu spam.',
      en: 'Staggered Publishing: Paces uploads to prevent social network anti-spam throttling.',
    },
  },
  {
    id: 'telegram-ops',
    number: 7,
    icon: '🤖',
    badge: 'Điều Hành Không Cần Laptop',
    title: {
      vi: 'Trạm Điều Hành Di Động Telegram (@Sophia_Bbot)',
      en: 'Mobile Command Center (@Sophia_Bbot)',
    },
    tag: {
      vi: 'FSM State-Machine Tự Động',
      en: 'Automated FSM State-Machine',
    },
    description: {
      vi: 'Khách hàng có thể điều hành toàn bộ nhà máy ngay trên điện thoại qua Telegram Bot. Tạo chiến dịch, xem số dư, duyệt video chỉ bằng tin nhắn chat.',
      en: 'Customers run the entire factory right from their smartphone via Telegram Bot. Create campaigns, check revenue, and approve videos with simple chat commands.',
    },
    capabilities: [
      { vi: 'Đầy đủ lệnh nghiệp vụ: /campaign, /status, /results, /discover, /payout, /missions, /ticket, /subscribe, /email, /analytics', en: 'Full command set: /campaign, /status, /results, /discover, /payout, /missions, /ticket, /subscribe, /email, /analytics' },
      { vi: 'Bàn phím tương tác Inline Keyboards hỗ trợ xem video mẫu và bấm duyệt một chạm', en: 'Interactive Inline Keyboards for one-tap video preview and approval' },
      { vi: 'Cảnh báo tự động về điện thoại khi có hoa hồng mới hoặc khi số dư tài khoản sắp hết', en: 'Real-time push alerts for new affiliate commissions and low balance warnings' },
    ],
    representativeRoutes: [
      '/api/webhooks/telegram',
      '/api/stream/campaigns/[id]',
      '/api/stats/live',
    ],
    representativeJobs: [
      'ops-telegram-alert.ts',
      'analytics-sync.ts',
    ],
    safetyPillar: {
      vi: 'Luồng bảo vệ bất khả xâm phạm: Webhook Telegram được bảo vệ nghiêm ngặt, không bao giờ ngắt kết nối.',
      en: 'Protected Flow: Telegram bot webhook is monitored and protected from regressions.',
    },
  },
  {
    id: 'economics-settlement',
    number: 8,
    icon: '⚡',
    badge: 'Đơn Vị Tính Toán MCU',
    title: {
      vi: 'Thanh Toán USDT & Kinh Tế Học MCU',
      en: 'USDT Settlement & MCU Economics',
    },
    tag: {
      vi: 'Thanh Toán Tiền Tệ Tự Động',
      en: 'Automated Multi-Currency Billing',
    },
    description: {
      vi: 'Mô hình kinh tế BYOC minh bạch (Apache-2.0 NO-SaaS). Tự vận hành 1-Key $10 FAL_KEY theo đơn vị MCU (Mission Compute Units) hoặc kết nối Remote ZAi MCP Key.',
      en: 'Transparent BYOC tokenomics (Apache-2.0 NO-SaaS). Self-host 1-Key $10 FAL_KEY metered in Mission Compute Units (MCU) or connect a Remote ZAi MCP Key.',
    },
    capabilities: [
      { vi: 'Cổng Miếu Toán $0.00 kiểm định hoàn vốn 90 ngày trước LLM/Microlink & tối ưu 1-Key $10 FAL_KEY Node-trong-Node: Probe ~$0.12–$0.19 (~55–75 video/$10), KOL Hybrid Kling Avatar v2 ~$0.32–$0.45 (~25–30 video/$10), Motion Pro ~$0.45–$0.68', en: '$0.00 deterministic 90-day Miếu Toán pre-gate before LLM/Microlink & 1-Key $10 FAL_KEY Node-in-Node economics: Probe ~$0.12–$0.19 (~55–75 videos/$10), Kling Avatar v2 KOL Hybrid ~$0.32–$0.45 (~25–30 videos/$10), Motion Pro ~$0.45–$0.68' },
      { vi: 'Cổng thanh toán SaaS công khai tắt mặc định (503 NO-SaaS) trên bản Apache-2.0 BYOC; mọi thỏa thuận Turnkey SOPs & ZAi MCP Key áp dụng non-VN jurisdiction', en: 'Public SaaS checkout disabled fail-closed (503 NO-SaaS) in Apache-2.0 BYOC mode; Turnkey SOPs & ZAi MCP Key engagements apply to non-VN jurisdiction only' },
      { vi: 'Cơ chế tính phí vượt hạn mức (Overage Billing) và bù trừ dunning tự động, không khóa tài khoản đột ngột', en: 'Graceful Overage Billing and automated dunning with zero sudden account locks' },
    ],
    representativeRoutes: [
      '/api/checkout',
      '/api/webhooks/nowpayments',
      '/api/user/billing-history',
    ],
    representativeJobs: [
      'd1-lock-reaper.ts',
      'dlq-reaper.ts',
    ],
    safetyPillar: {
      vi: 'Khóa nguyên tử D1 Atomic Lock: Chống thanh toán trùng lặp (Double-spend) và chống gian lận IPN.',
      en: 'D1 Atomic Lock: Anti-replay, anti-double-spend idempotency on all IPN webhooks.',
    },
  },
];
