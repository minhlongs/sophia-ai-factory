/**
 * guide-prerender-scenarios-part1.ts
 * Pre-Render Scenarios 1 & 2 (1-Key Beginner & Custom SaaS Miếu Toán).
 * Layer: seed/guide
 */

import type { GuidePrerenderScenario } from './guide-prerender-types';

export const GUIDE_PRERENDER_SCENARIOS_PART1: readonly GuidePrerenderScenario[] = [
  {
    id: 'scenario-1-newbie-1key',
    stepNumber: '01',
    shortTab: {
      vi: '1. Người mới (1 Khóa FAL_KEY)',
      en: '1. Newbie (1-Key FAL_KEY)',
    },
    badge: {
      vi: 'Khuyên dùng để chạy đơn đầu tiên · $10 BYOK',
      en: 'Recommended First Render · $10 BYOK',
    },
    title: {
      vi: 'Tình huống 1 — Người Mới 100% (1 Khóa FAL_KEY $10 + Kèo ZAi Radar, Chưa Nối YouTube / Chưa Gắn R2)',
      en: 'Scenario 1 — 100% Beginner (1 Single $10 FAL_KEY + ZAi Deal Radar, No YouTube / No R2 Yet)',
    },
    profile: {
      vi: 'Bạn mới nạp $10 vào fal.ai (tắt Auto-Topup), chưa kết nối kênh YouTube OAuth và chưa gắn Cloudflare R2. Bạn muốn đúc thành công video MP4 thật đầu tiên có gắn link affiliate của chính mình.',
      en: 'You just deposited $10 into fal.ai (Auto-Topup OFF), with zero YouTube OAuth channel and zero Cloudflare R2 connected. You want to render your first real affiliate MP4 safely.',
    },
    costSummary: {
      vi: 'Pre-flight Gates 1–6: $0.00 · Render Probe ~$0.12–$0.19 · KOL Hybrid ~$0.32–$0.45',
      en: 'Pre-flight Gates 1–6: $0.00 · Probe Render ~$0.12–$0.19 · KOL Hybrid ~$0.32–$0.45',
    },
    prerequisites: [
      {
        item: {
          vi: 'Dán 1 khóa fal-ai (FAL_KEY) duy nhất — BE tự đánh dấu voiceByokReady = true VÀ videoByokReady = true',
          en: 'Paste 1 single fal-ai (FAL_KEY) — BE marks BOTH voiceByokReady = true AND videoByokReady = true',
        },
        status: 'required',
        location: '/dashboard/settings?tab=apiKeys',
      },
      {
        item: {
          vi: 'Mở khóa Kill Switch 1 chạm ngay trong thẻ Gate 1 nếu báo KILL_SWITCH_ACTIVE_OR_UNKNOWN',
          en: 'Unlock Kill Switch 1-click inside the Gate 1 card if KILL_SWITCH_ACTIVE_OR_UNKNOWN appears',
        },
        status: 'required',
        location: '/video-studio',
      },
      {
        item: {
          vi: 'YouTube OAuth & Cloudflare R2 — để trống vẫn renderReady = true (chỉ hiện optionalNotices: YOUTUBE_CHANNEL_MISSING)',
          en: 'YouTube OAuth & Cloudflare R2 — leave blank, renderReady stays true (only optionalNotices: YOUTUBE_CHANNEL_MISSING)',
        },
        status: 'leave-blank',
        location: '/dashboard/settings?tab=connections',
      },
    ],
    studioFields: [
      {
        fieldKey: 'niche / productName',
        value: 'saas_global · ZAi Deal Radar PRIORITY',
        note: {
          vi: 'Bấm 1-Click Nạp Kèo để điền sẵn productUrl, commissionTerms & estimatedCommissionUsd từ kèo PRIORITY',
          en: 'Click 1-Click Load Deal to prefill productUrl, commissionTerms & estimatedCommissionUsd from a PRIORITY deal',
        },
      },
      {
        fieldKey: 'affiliateCode',
        value: 'your_real_partner_id (!= "" && != "sophia_partner")',
        note: {
          vi: 'Bấm Đăng ký & Lấy Link Kèo ↗ để lấy mã thật; bỏ trống hoặc dùng sophia_partner sẽ bị chặn ở $0.00 (MISSING_CREATOR_AFFILIATE_CODE)',
          en: 'Grab your real partner code via signup link; blank or sophia_partner is blocked at $0.00 (MISSING_CREATOR_AFFILIATE_CODE)',
        },
      },
      {
        fieldKey: 'jurisdiction / maxRenderCostCents',
        value: 'GLOBAL | US · 250 ($2.50)',
        note: {
          vi: 'saas_global hợp lệ toàn cầu và tự chèn FTC 16 C.F.R. § 255 (#ad)',
          en: 'saas_global is allowed globally and auto-injects FTC 16 C.F.R. § 255 (#ad)',
        },
      },
    ],
    beTrace: [
      {
        vi: 'Gate 1 (opc-gate1-readiness.ts): killSwitchReady && voiceByokReady && videoByokReady = true chỉ với 1 khóa fal-ai.',
        en: 'Gate 1 (opc-gate1-readiness.ts): killSwitchReady && voiceByokReady && videoByokReady = true with 1 fal-ai key.',
      },
      {
        vi: 'Gate 2–5 ($0.00): Kiểm mã creator affiliateCode, tạo link /api/track/[id]?cid=..., chạy Miếu Toán 90 ngày, khóa SHA-256 kịch bản.',
        en: 'Gates 2–5 ($0.00): Validates creator affiliateCode, generates /api/track/[id]?cid=..., runs 90-day Miếu Toán, locks script SHA-256.',
      },
      {
        vi: 'Gate 7 (D1 Durable Runner): Bấm 1-Click Approve & Render MP4 → UI gọi POST /api/campaign-approvals/tick mỗi 5s (advanceTenantDurableWorkflows, ngân sách 20s/tick, không cần quyền admin, không nghẽn Inngest Cloud).',
        en: 'Gate 7 (D1 Durable Runner): Click 1-Click Approve & Render MP4 → UI polls POST /api/campaign-approvals/tick every 5s (advanceTenantDurableWorkflows, 20s budget/tick, zero admin role, zero Inngest Cloud bottleneck).',
      },
    ],
    expectedOutput: {
      vi: 'executionPublishWorker giữ run.state = "rendered" và failure_reason = "publish_skipped_no_channel" (không lỗi). Bạn phát & tải ngay MP4 trên v3.fal.media (lưu 7 ngày), nâng 60fps bằng WebCodecs và copy PinnedCommentCopyCard để tự đăng thủ công.',
      en: 'executionPublishWorker keeps run.state = "rendered" with failure_reason = "publish_skipped_no_channel" (non-fatal). Play/download the 7-day v3.fal.media MP4 immediately, upscale to 60fps via WebCodecs, and copy PinnedCommentCopyCard for manual posting.',
    },
    ctas: [
      { label: { vi: 'Dán 1 khóa FAL_KEY', en: 'Paste 1 FAL_KEY' }, href: '/dashboard/settings?tab=apiKeys' },
      { label: { vi: 'Mở /video-studio', en: 'Open /video-studio' }, href: '/video-studio' },
    ],
  },
  {
    id: 'scenario-2-custom-saas-mieu-toan',
    stepNumber: '02',
    shortTab: {
      vi: '2. Thẩm định SaaS & Miếu Toán',
      en: '2. Custom SaaS & Miếu Toán',
    },
    badge: {
      vi: 'Cổng Toán Học $0.00 · Hoàn Vốn < 90 Ngày',
      en: '$0.00 Math Pre-Gate · <90-Day Payback',
    },
    title: {
      vi: 'Tình huống 2 — Tự Thẩm Định Kèo SaaS Mới & Vượt Cổng Miếu Toán 90 Ngày ($0.00 Pre-Gate)',
      en: 'Scenario 2 — Vet a Custom SaaS Offer & Pass the 90-Day Miếu Toán Gate ($0.00 Pre-Gate)',
    },
    profile: {
      vi: 'Bạn tự tìm một kèo SaaS ngoài danh sách ZAi Radar (ví dụ hoa hồng 22% recurring 12 tháng) và muốn kiểm định chắc chắn kèo có lãi trước khi tốn 1 xu LLM hay fal.ai.',
      en: 'You found an external SaaS affiliate program (e.g. 22% recurring for 12 months) and want deterministic unit-economics proof before spending a cent on LLM or fal.ai.',
    },
    costSummary: {
      vi: 'Domain Probe + Lưu Offer + Miếu Toán: $0.00 tuyệt đối · Chặn cứng RED_VETO ở $0.00',
      en: 'Domain Probe + Save Offer + Miếu Toán: $0.00 deterministic · Hard-blocks RED_VETO at $0.00',
    },
    prerequisites: [
      {
        item: {
          vi: 'Chạy Live BYOK Domain Probe (4 trạng thái fpr.js + 6 bộ lọc Hard-Reject như cookie < trial)',
          en: 'Run Live BYOK Domain Probe (4-state fpr.js detection + 6 Hard-Reject filters such as cookie < trial)',
        },
        status: 'required',
        location: '/video-studio',
      },
      {
        item: {
          vi: 'Bấm 💾 Lưu & Xác Minh Offer ($0.00) để ghi vào danh mục D1 trước khi dựng chiến dịch',
          en: 'Click 💾 Save & Verify Offer ($0.00) to persist the verified offer in D1 before launching',
        },
        status: 'required',
        location: '/video-studio',
      },
    ],
    studioFields: [
      {
        fieldKey: 'commissionTerms',
        value: '22% recurring (12 months)',
        note: {
          vi: 'Nếu chỉ có % mà không có số USD, commission-terms-parser.ts trả về undefined (không bịa giá) và ghim B-Roll ở Probe (standard_4beat)',
          en: 'If percentage-only without USD amount, commission-terms-parser.ts returns undefined (never fabricates price) and pins B-Roll to Probe (standard_4beat)',
        },
      },
      {
        fieldKey: 'estimatedCommissionUsd',
        value: '21.78',
        note: {
          vi: 'Nhập ước tính USD thực nhận để BE tính hoa hồng chiết khấu churn 90 ngày (B2B 3%/tháng, B2C 6%/tháng) và mở khóa GREEN_GO',
          en: 'Supply estimated USD commission so BE computes 90-day churn-discounted payback (B2B 3%/mo, B2C 6%/mo) and unlocks GREEN_GO',
        },
      },
      {
        fieldKey: 'V_BE Formula',
        value: 'V_BE = C_video / (0.015 × 0.03 × P_comm_90d × 0.95)',
        note: {
          vi: 'Mặc định: CTR = 1.5%, CR = 3%, R_refund = 5%. Điểm Tướng: V_BE <= 300 (30đ), <= 1,500 (20đ), <= 5,000 (10đ), > 5,000 (0đ)',
          en: 'Defaults: CTR = 1.5%, CR = 3%, R_refund = 5%. Tướng score: V_BE <= 300 (30pt), <= 1,500 (20pt), <= 5,000 (10pt), > 5,000 (0pt)',
        },
      },
    ],
    beTrace: [
      {
        vi: 'Ngũ Sự 100 điểm (mieu-toan-evaluator.ts): Đạo (Search 25 / Problem-Aware 18 / Cold 5) + Thiên (Rising 15 / Evergreen 12 / Declining 3) + Địa (Low friction 20 / High 8) + Tướng (0–30) + Pháp (Non-mock + BYOK cap = 10).',
        en: '100-Point Ngũ Sự Score (mieu-toan-evaluator.ts): Đạo (Search 25 / Problem-Aware 18 / Cold 5) + Thiên (Rising 15 / Evergreen 12 / Declining 3) + Địa (Low friction 20 / High 8) + Tướng (0–30) + Pháp (Non-mock + BYOK cap = 10).',
      },
      {
        vi: 'Phán quyết < 55 điểm hoặc V_BE > 5,000 hoặc offer giả lập → RED_VETO (MIEU_TOAN_RED_NO_GO), dừng ngay tại $0.00.',
        en: 'Verdict < 55 pts, V_BE > 5,000, or mock offer → RED_VETO (MIEU_TOAN_RED_NO_GO), hard-blocked at $0.00.',
      },
      {
        vi: '55–74 điểm → YELLOW_PROBE_ONLY (tự động ghim standard_4beat); >= 75 điểm → GREEN_GO (mở khóa motion_pro_i2v khi maxRenderCostCents >= 120).',
        en: '55–74 pts → YELLOW_PROBE_ONLY (auto-clamped to standard_4beat); >= 75 pts → GREEN_GO (unlocks motion_pro_i2v when maxRenderCostCents >= 120).',
      },
    ],
    expectedOutput: {
      vi: 'Nhận bảng điểm Ngũ Sự + V_BE minh bạch trước khi gọi LLM. Kèo đạt GREEN_GO hoặc YELLOW_PROBE_ONLY tự động chuyển sang bước tạo kịch bản khóa SHA-256.',
      en: 'Receive a deterministic Ngũ Sự scorecard + V_BE readout before any LLM call. GREEN_GO or YELLOW_PROBE_ONLY proceeds directly into SHA-256 script locking.',
    },
    ctas: [
      { label: { vi: 'Thẩm định kèo tại /video-studio', en: 'Vet Offer in /video-studio' }, href: '/video-studio' },
      { label: { vi: 'Xem 10 SOP Runbooks', en: 'Read 10 SOP Runbooks' }, href: '/dashboard/docs/runbooks' },
    ],
  },
];
