/**
 * guide-prerender-scenarios-part2.ts
 * Pre-Render Scenarios 3 & 4 (Crypto Jurisdiction & Persona/Motion Pro/Capital Ladder).
 * Layer: seed/guide
 */

import type { GuidePrerenderScenario } from './guide-prerender-types';

export const GUIDE_PRERENDER_SCENARIOS_PART2: readonly GuidePrerenderScenario[] = [
  {
    id: 'scenario-3-crypto-jurisdiction',
    stepNumber: '03',
    shortTab: {
      vi: '3. Crypto & Pháp Lý Fail-Closed',
      en: '3. Crypto Fail-Closed Compliance',
    },
    badge: {
      vi: 'Chỉ Mở US / EU / JP · Chặn VN / SG / GLOBAL',
      en: 'US / EU / JP Only · Blocks VN / SG / GLOBAL',
    },
    title: {
      vi: 'Tình huống 3 — Đúc Video Ngách Crypto Global & Ma Trận Pháp Lý Fail-Closed',
      en: 'Scenario 3 — Crypto Global Videos & Fail-Closed Jurisdiction Matrix (US / EU / JP vs VN / SG / GLOBAL)',
    },
    profile: {
      vi: 'Bạn chạy kèo sàn giao dịch / ví Crypto (Binance, Bybit) cho khán giả quốc tế và cần tránh bị hệ thống chặn ở $0.00 hoặc khóa kênh do thiếu khuyến cáo rủi ro.',
      en: 'You promote international Crypto exchanges/wallets (Binance, Bybit) and must pass the fail-closed compliance guard without channel strikes.',
    },
    costSummary: {
      vi: 'Kiểm định pháp lý & từ vựng: $0.00 · Từ chối tức thì nếu chọn sai thị trường',
      en: 'Jurisdiction & lexical guard: $0.00 · Instant fail-closed rejection on unassessed markets',
    },
    prerequisites: [
      {
        item: {
          vi: 'Chọn Persona có niche = crypto_global (hoặc để trống personaId); ghép Persona SaaS vào Crypto sẽ lỗi PERSONA_NICHE_MISMATCH',
          en: 'Select a Persona with niche = crypto_global (or leave personaId blank); mixing a SaaS Persona triggers PERSONA_NICHE_MISMATCH',
        },
        status: 'required',
        location: '/video-studio',
      },
      {
        item: {
          vi: 'Lấy mã ref thật từ Binance (ref) hoặc Bybit (affiliate_id) và dán postback /api/postback/binance hoặc /bybit',
          en: 'Grab your real Binance (ref) or Bybit (affiliate_id) code and wire /api/postback/binance or /bybit',
        },
        status: 'required',
        location: '/video-studio',
      },
    ],
    studioFields: [
      {
        fieldKey: 'niche',
        value: 'crypto_global',
        note: {
          vi: 'Kích hoạt chế độ kiểm định tài chính có điều kiện (Regulated Financial Promotion)',
          en: 'Activates Regulated Financial Promotion fail-closed mode',
        },
      },
      {
        fieldKey: 'jurisdiction',
        value: 'US | EU | JP',
        note: {
          vi: 'VN → VIETNAM_PROMOTIONAL_BAN (NĐ 52/2024/NĐ-CP) · SG → SINGAPORE_MAS_PSN08_RETAIL_BAN (MAS PSN08) · GLOBAL → JURISDICTION_UNASSESSED_OR_BLOCKED',
          en: 'VN → VIETNAM_PROMOTIONAL_BAN (Decree 52/2024/NĐ-CP) · SG → SINGAPORE_MAS_PSN08_RETAIL_BAN (MAS PSN08) · GLOBAL → JURISDICTION_UNASSESSED_OR_BLOCKED',
        },
      },
      {
        fieldKey: 'Lexical Guard',
        value: 'PROHIBITED_FINANCIAL_CLAIM = 0',
        note: {
          vi: 'Không dùng câu cam kết lợi nhuận / không rủi ro; bộ lọc từ vựng chặn ngay trước khi render',
          en: 'Never use guaranteed-profit or risk-free claims; lexical guard rejects before render',
        },
      },
    ],
    beTrace: [
      {
        vi: 'US: Tự động chèn FTC 16 C.F.R. § 255.5 + CFTC Rule 4.41 + thẻ khuyến cáo cuối video 15 giây.',
        en: 'US: Auto-injects FTC 16 C.F.R. § 255.5 + CFTC Rule 4.41 + mandatory 15-second end-card.',
      },
      {
        vi: 'EU: Tự động chèn khuyến cáo MiCA Regulation (EU 2023/1114) Art. 7 & 53.',
        en: 'EU: Auto-injects MiCA Regulation (EU 2023/1114) Art. 7 & 53 disclosures.',
      },
      {
        vi: 'JP: Tự động chèn khuyến cáo sàn đăng ký Japan FSA (Payment Services Act / FIEA).',
        en: 'JP: Auto-injects Japan FSA (Payment Services Act / FIEA) registered exchange disclosure.',
      },
    ],
    expectedOutput: {
      vi: 'Video Crypto vượt cổng pháp lý được gắn sẵn watermark/end-card chuẩn thị trường mục tiêu và khóa vào payload_sha256 để CEO duyệt 1 chạm.',
      en: 'Compliant Crypto video ships with market-specific disclosures baked into the payload_sha256 for 1-tap CEO approval.',
    },
    ctas: [
      { label: { vi: 'Mở Video Studio (Crypto)', en: 'Open Video Studio (Crypto)' }, href: '/video-studio' },
      { label: { vi: 'Mở Cổng Duyệt CEO', en: 'Open CEO Approvals' }, href: '/dashboard/approvals' },
    ],
  },
  {
    id: 'scenario-4-persona-motion-pro-ladder',
    stepNumber: '04',
    shortTab: {
      vi: '4. KOL Persona, Motion Pro & Vốn',
      en: '4. Persona, Motion Pro & Ladder',
    },
    badge: {
      vi: 'Veo 3.1 Fast · FAL-RTK -50% · Capital Ladder',
      en: 'Veo 3.1 Fast · FAL-RTK -50% · Capital Ladder',
    },
    title: {
      vi: 'Tình huống 4 — Khóa Nhân Vật KOL Persona, Motion B-Roll Pro (Veo 3.1) & Bậc Thang Vốn Capital Ladder',
      en: 'Scenario 4 — Lock KOL Persona, Motion B-Roll Pro (Veo 3.1 Fast) & Capital Ladder Scaling',
    },
    profile: {
      vi: 'Bạn muốn xây dựng 1 nhân vật KOL xuyên suốt nhiều video, gắn Anchor Stack trên /c/[slug] và nâng cấp chất lượng sang Motion B-Roll Pro mà không bị đội chi phí API.',
      en: 'You want one consistent KOL face across videos, an Anchor Stack at /c/[slug], and Motion B-Roll Pro quality without paying hidden GPU billing cliffs.',
    },
    costSummary: {
      vi: 'TIER_1_5 Hybrid ~$0.35–$0.55 · Motion Pro ~$0.45–$0.68 (tối đa 3 probe/72h mỗi kèo mới)',
      en: 'TIER_1_5 Hybrid ~$0.35–$0.55 · Motion Pro ~$0.45–$0.68 (max 3 probes/72h per unproven offer)',
    },
    prerequisites: [
      {
        item: {
          vi: 'Tạo nhanh KOL Persona ngay trong form (StarterPersonaQuickCreate) để cấp mặt nhân vật, giọng khớp giới tính & trang /c/[slug] + /c/[slug]/md',
          en: 'Create a KOL Persona inline (StarterPersonaQuickCreate) to lock face, gender-matched voice & /c/[slug] + /c/[slug]/md Anchor Stack',
        },
        status: 'required',
        location: '/video-studio',
      },
      {
        item: {
          vi: 'Đảm bảo điểm Miếu Toán >= 75 (GREEN_GO) nếu muốn mở khóa Motion B-Roll Pro (motion_pro_i2v)',
          en: 'Ensure Miếu Toán score >= 75 (GREEN_GO) to unlock Motion B-Roll Pro (motion_pro_i2v)',
        },
        status: 'required',
        location: '/video-studio',
      },
    ],
    studioFields: [
      {
        fieldKey: 'maxRenderCostCents',
        value: '120..250 (Gate 1 ceiling: 2500 = $25.00)',
        note: {
          vi: 'motion_pro_i2v yêu cầu >= 120 cents ($1.20); vượt 2500 cents sẽ báo BUDGET_CAP_EXCEEDED',
          en: 'motion_pro_i2v requires >= 120 cents ($1.20); exceeding 2500 cents triggers BUDGET_CAP_EXCEEDED',
        },
      },
      {
        fieldKey: 'talkingHeadMode / brollMode',
        value: 'fal_3key_economy · motion_pro_i2v',
        note: {
          vi: 'fal_3key_economy chạy 1-Key KOL Trung Quốc Kling Avatar v2 ($0.0562/s) + Real SaaS UI & Veo 3.1 Fast 4s I2V (tùy chọn auto_heygen)',
          en: 'fal_3key_economy runs 1-Key Chinese KOL Kling Avatar v2 ($0.0562/s) + Real SaaS UI & Veo 3.1 Fast 4s I2V (optional auto_heygen)',
        },
      },
      {
        fieldKey: 'personaId',
        value: 'niche === campaign.niche (/c/[slug])',
        note: {
          vi: 'Khớp đúng ngách để tự nạp Anchor Stack 3 công cụ vào /c/[slug] & bình luận ghim',
          en: 'Must match campaign niche to auto-hydrate the 3-tool Anchor Stack into /c/[slug] & pinned comments',
        },
      },
    ],
    beTrace: [
      {
        vi: 'FAL-RTK Guard (fal-rtk-duration-guard.ts): Ép bậc thời lượng tránh vách tính tiền (Veo 3.1: 4.01..4.8s → 4s giảm 33%, 6.01..6.5s → 6s giảm 25%; Kling <= 7.5s → 5s giảm 50%; Seedance 5.01..5.8s → 5s), ép generate_audio: false trên Veo 3.1 (chặn thuế +50% audio thừa) & bgm: false trên Vidu + SHA-256 dedup cache.',
        en: 'FAL-RTK Guard (fal-rtk-duration-guard.ts): Clamps fractional billing cliffs (Veo 3.1: 4.01..4.8s → 4s -33%, 6.01..6.5s → 6s -25%; Kling <= 7.5s → 5s -50%; Seedance 5.01..5.8s → 5s), forces generate_audio: false on Veo 3.1 (blocks +50% native audio tax) & bgm: false on Vidu + SHA-256 dedup cache.',
      },
      {
        vi: 'Capital Ladder (capital-ladder.ts): TIER_0_SCOUT ($0.005) → TIER_1_PROBE ($0.03–$0.12) / TIER_1_5_HYBRID_20_80 ($0.35–$0.55, tối đa 3 video probe / 72h cho kèo chưa chứng minh → TIER_1_5_HYBRID_72H_CAP_REACHED).',
        en: 'Capital Ladder (capital-ladder.ts): TIER_0_SCOUT ($0.005) → TIER_1_PROBE ($0.03–$0.12) / TIER_1_5_HYBRID_20_80 ($0.35–$0.55, max 3 probe videos / 72h per unproven offer → TIER_1_5_HYBRID_72H_CAP_REACHED).',
      },
      {
        vi: 'Thăng hạng TIER_2 chỉ mở khi có tín hiệu thật: clicks72h >= 15 HOẶC trialLeads >= 2 HOẶC conversions >= 1 HOẶC EPMV >= 2 × (cost / 1000).',
        en: 'TIER_2 promotion unlocks only on live signal: clicks72h >= 15 OR trialLeads >= 2 OR conversions >= 1 OR EPMV >= 2 × (cost / 1000).',
      },
    ],
    expectedOutput: {
      vi: 'Video KOL nhất quán có trang GEO Hub /c/[slug] sống động, tự cắt giảm chi phí GPU tới 50% nhờ FAL-RTK và bị khóa chặt ngân sách thăm dò theo Capital Ladder.',
      en: 'Consistent KOL video linked to a live /c/[slug] GEO Hub, saving up to 50% on GPU cliffs via FAL-RTK while staying protected by Capital Ladder caps.',
    },
    ctas: [
      { label: { vi: 'Tạo Persona & Motion Pro', en: 'Create Persona & Motion Pro' }, href: '/video-studio' },
      { label: { vi: 'Xem 10 SOP Runbooks', en: 'View 10 SOP Runbooks' }, href: '/dashboard/docs/runbooks' },
    ],
  },
];
