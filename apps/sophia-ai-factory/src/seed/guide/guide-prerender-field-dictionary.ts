/**
 * guide-prerender-field-dictionary.ts
 * 14-Field /video-studio (NicheCampaignForm) Backend Input Contract Dictionary.
 * Layer: seed/guide
 */

import type { GuideStudioFieldContract } from './guide-prerender-types';

export const GUIDE_STUDIO_FIELD_CONTRACTS: readonly GuideStudioFieldContract[] = [
  {
    order: 1,
    fieldKey: 'niche',
    uiLabel: { vi: 'Ngách chiến dịch', en: 'Campaign Niche' },
    required: 'mandatory',
    backendRule: {
      vi: 'Chỉ nhận saas_global hoặc crypto_global; quyết định bộ luật pháp lý & bộ lọc Persona.',
      en: 'Accepts saas_global or crypto_global; controls compliance guard & Persona niche match.',
    },
    validExample: 'saas_global',
    errorCodeAndFix: {
      vi: 'Nếu chọn crypto_global, bắt buộc đặt jurisdiction là US/EU/JP và Persona cùng ngách.',
      en: 'When using crypto_global, set jurisdiction to US/EU/JP and match Persona niche.',
    },
  },
  {
    order: 2,
    fieldKey: 'blueprintId',
    uiLabel: { vi: 'Khung kịch bản (Blueprint)', en: 'Video Blueprint' },
    required: 'mandatory',
    backendRule: {
      vi: 'Khớp 1-1 với registry trong niche-video-service.ts để sinh storyboard chuẩn.',
      en: 'Must match a registered blueprint ID in niche-video-service.ts for storyboard generation.',
    },
    validExample: 'saas_problem_agitation_solution',
    errorCodeAndFix: {
      vi: 'BLUEPRINT_NOT_FOUND → chọn lại từ danh sách dropdown thay vì truyền ID tự gõ.',
      en: 'BLUEPRINT_NOT_FOUND → pick a registered blueprint from the dropdown selector.',
    },
  },
  {
    order: 3,
    fieldKey: 'productName',
    uiLabel: { vi: 'Tên sản phẩm / Kèo', en: 'Product / Offer Name' },
    required: 'mandatory',
    backendRule: {
      vi: 'Tên thương hiệu thật để tạo Hook <= 12 từ, ProofCard và tiêu đề mô tả.',
      en: 'Real product name used in <=12-word Hook, ProofCard, and video metadata.',
    },
    validExample: 'Supabase Pro',
    errorCodeAndFix: {
      vi: 'Không để trống hoặc dùng tên giả lập (mock) → dễ bị Miếu Toán loại.',
      en: 'Never leave blank or use mock placeholders → rejected by Miếu Toán.',
    },
  },
  {
    order: 4,
    fieldKey: 'productUrl',
    uiLabel: { vi: 'URL đích sản phẩm', en: 'Product Destination URL' },
    required: 'mandatory',
    backendRule: {
      vi: 'URL https:// hợp lệ; dùng để sinh link tracking mạng affiliate và chụp UI thật 9:16.',
      en: 'Valid https:// URL; used for network tracked link generation and 9:16 real UI capture.',
    },
    validExample: 'https://supabase.com/pricing',
    errorCodeAndFix: {
      vi: 'URL thiếu https:// hoặc tên miền lỗi sẽ làm Microlink UI capture fallback.',
      en: 'Missing https:// or unreachable domains trigger Microlink UI fallback.',
    },
  },
  {
    order: 5,
    fieldKey: 'affiliateCode',
    uiLabel: { vi: 'Mã Affiliate của bạn (BYOK)', en: 'Creator Affiliate Code (BYOK)' },
    required: 'mandatory',
    backendRule: {
      vi: 'Bắt buộc cho chiến dịch thật; CẤM bỏ trống hoặc dùng "sophia_partner" (Domain B 0% phí).',
      en: 'Mandatory for live campaigns; CANNOT be empty or "sophia_partner" (0% fee Domain B).',
    },
    validExample: 'alex_saas_2026',
    errorCodeAndFix: {
      vi: 'MISSING_CREATOR_AFFILIATE_CODE ($0.00) → nhập mã partner thật từ mạng affiliate của bạn.',
      en: 'MISSING_CREATOR_AFFILIATE_CODE ($0.00) → enter your real partner code from the affiliate network.',
    },
  },
  {
    order: 6,
    fieldKey: 'subId',
    uiLabel: { vi: 'Mã theo dõi Sub-ID', en: 'Attribution Sub-ID' },
    required: 'optional',
    backendRule: {
      vi: 'Tự ánh xạ vào tham số từng mạng (ps_xid, fp_sub, campaign, dub_id, tolt_id, subId2, sub_id) qua /api/track/[id]?cid=....',
      en: 'Auto-mapped per network (ps_xid, fp_sub, campaign, dub_id, tolt_id, subId2, sub_id) behind /api/track/[id]?cid=....',
    },
    validExample: 'yt_shorts_hookA',
    errorCodeAndFix: {
      vi: 'Để trống BE tự sinh mã 8 ký tự duy nhất từ bảng tracking_links.',
      en: 'Leave blank to let BE auto-generate an 8-char tracking_links ID.',
    },
  },
  {
    order: 7,
    fieldKey: 'vanityCoupon',
    uiLabel: { vi: 'Mã giảm giá riêng (Coupon)', en: 'Vanity Coupon Code' },
    required: 'optional',
    backendRule: {
      vi: 'Chèn trực tiếp vào CTA cuối video và PinnedCommentCopyCard nếu kèo hỗ trợ.',
      en: 'Injected into end-screen CTA overlay and PinnedCommentCopyCard when provided.',
    },
    validExample: 'SOPHIA20',
    errorCodeAndFix: {
      vi: 'Không bịa mã giảm giá nếu mạng affiliate chưa cấp để tránh mất uy tín kênh.',
      en: 'Leave blank if the program has not issued a real promo code.',
    },
  },
  {
    order: 8,
    fieldKey: 'jurisdiction',
    uiLabel: { vi: 'Thị trường mục tiêu', en: 'Target Jurisdiction' },
    required: 'mandatory',
    backendRule: {
      vi: 'saas_global mở cả 6 (GLOBAL/US/EU/SG/JP/VN). crypto_global CHỈ mở US, EU, JP; chặn cứng VN, SG, GLOBAL.',
      en: 'saas_global allows all 6 (GLOBAL/US/EU/SG/JP/VN). crypto_global allows ONLY US, EU, JP; hard-blocks VN, SG, GLOBAL.',
    },
    validExample: 'US',
    errorCodeAndFix: {
      vi: 'VIETNAM_PROMOTIONAL_BAN / SINGAPORE_MAS_PSN08_RETAIL_BAN / JURISDICTION_UNASSESSED_OR_BLOCKED → đổi sang US, EU hoặc JP cho Crypto.',
      en: 'VIETNAM_PROMOTIONAL_BAN / SINGAPORE_MAS_PSN08_RETAIL_BAN / JURISDICTION_UNASSESSED_OR_BLOCKED → select US, EU, or JP for Crypto.',
    },
  },
  {
    order: 9,
    fieldKey: 'commissionTerms',
    uiLabel: { vi: 'Điều khoản hoa hồng', en: 'Commission Terms' },
    required: 'conditional',
    backendRule: {
      vi: 'commission-terms-parser.ts tách % recurring & số tháng; nếu chỉ có % mà thiếu USD thì trả undefined và ghim Probe.',
      en: 'commission-terms-parser.ts parses % recurring & duration; percentage-only without USD returns undefined and pins Probe.',
    },
    validExample: '22% recurring (12 months)',
    errorCodeAndFix: {
      vi: 'Luôn điền kèm estimatedCommissionUsd khi điều khoản chỉ ghi phần trăm.',
      en: 'Always pair percentage-only terms with estimatedCommissionUsd.',
    },
  },
  {
    order: 10,
    fieldKey: 'estimatedCommissionUsd',
    uiLabel: { vi: 'Hoa hồng ước tính (USD)', en: 'Estimated Commission (USD)' },
    required: 'conditional',
    backendRule: {
      vi: 'Đầu vào tính P_comm_90d (chiết khấu churn B2B 3%/tháng, B2C 6%/tháng) và điểm V_BE của Miếu Toán.',
      en: 'Feeds 90-day churn-discounted P_comm_90d (B2B 3%/mo, B2C 6%/mo) and Miếu Toán V_BE.',
    },
    validExample: '21.78',
    errorCodeAndFix: {
      vi: 'MIEU_TOAN_RED_NO_GO (V_BE > 5,000 hoặc điểm < 55) → chọn kèo hoa hồng cao hơn hoặc hạ sang chế độ Probe.',
      en: 'MIEU_TOAN_RED_NO_GO (V_BE > 5,000 or score < 55) → pick a higher-commission offer or switch to Probe.',
    },
  },
  {
    order: 11,
    fieldKey: 'privacyStatus',
    uiLabel: { vi: 'Quyền riêng tư xuất bản', en: 'Publish Privacy Status' },
    required: 'optional',
    backendRule: {
      vi: 'Áp dụng cho YouTube OAuth (private | unlisted | public); bị bỏ qua an toàn nếu chưa nối kênh.',
      en: 'Applies to YouTube OAuth uploads (private | unlisted | public); safely skipped if no channel is connected.',
    },
    validExample: 'unlisted',
    errorCodeAndFix: {
      vi: 'Nên để unlisted cho 3 video đầu để duyệt hiển thị thực tế trước khi bật public.',
      en: 'Use unlisted for your first 3 videos to inspect playback before switching to public.',
    },
  },
  {
    order: 12,
    fieldKey: 'maxRenderCostCents',
    uiLabel: { vi: 'Trần chi phí render (cents)', en: 'Max Render Cost Cap (cents)' },
    required: 'mandatory',
    backendRule: {
      vi: 'Mặc định 250 ($2.50); trần cứng Gate 1 = 2500 ($25.00). Motion Pro (motion_pro_i2v) cần >= 120 ($1.20).',
      en: 'Default 250 ($2.50); Gate 1 hard ceiling = 2500 ($25.00). Motion Pro (motion_pro_i2v) requires >= 120 ($1.20).',
    },
    validExample: '250',
    errorCodeAndFix: {
      vi: 'BUDGET_CAP_EXCEEDED (> 2500 cents) → hạ về <= 2500; nếu dưới 120 cents BE tự ghim B-Roll về standard_4beat.',
      en: 'BUDGET_CAP_EXCEEDED (> 2500 cents) → lower to <= 2500; below 120 cents auto-clamps B-Roll to standard_4beat.',
    },
  },
  {
    order: 13,
    fieldKey: 'personaId',
    uiLabel: { vi: 'Nhân vật KOL (Persona)', en: 'KOL Persona' },
    required: 'optional',
    backendRule: {
      vi: 'Khóa mặt KOL, giọng khớp giới tính và nạp GEO Hub /c/[slug] + Anchor Stack; bắt buộc cùng niche.',
      en: 'Locks KOL face, gender-matched voice, and hydrates /c/[slug] Anchor Stack; must match campaign niche.',
    },
    validExample: 'prs_saas_alex_01',
    errorCodeAndFix: {
      vi: 'PERSONA_NICHE_MISMATCH → chọn Persona khớp saas_global/crypto_global hoặc tạo mới bằng StarterPersonaQuickCreate.',
      en: 'PERSONA_NICHE_MISMATCH → pick a niche-matched Persona or create one inline via StarterPersonaQuickCreate.',
    },
  },
  {
    order: 14,
    fieldKey: 'talkingHeadMode & brollMode',
    uiLabel: { vi: 'Chế độ KOL & B-Roll', en: 'Talking-Head & B-Roll Mode' },
    required: 'mandatory',
    backendRule: {
      vi: 'talkingHeadMode: fal_3key_economy (1-Key/3-Key fal.ai Kling Avatar v2 / OmniHuman v2) hoặc auto_heygen (HeyGen tự động failover fal); brollMode: standard_4beat | motion_pro_i2v (chỉ mở khi GREEN_GO + >= 120 cents).',
      en: 'talkingHeadMode: fal_3key_economy (1-Key/3-Key fal.ai Kling Avatar v2 / OmniHuman v2) or auto_heygen (auto HeyGen with fal failover); brollMode: standard_4beat | motion_pro_i2v (requires GREEN_GO + >= 120 cents).',
    },
    validExample: 'fal_3key_economy + standard_4beat',
    errorCodeAndFix: {
      vi: 'Nếu Miếu Toán ra YELLOW_PROBE_ONLY (55–74đ), BE tự ép brollMode về standard_4beat để bảo vệ vốn.',
      en: 'On YELLOW_PROBE_ONLY (55–74 pts), BE automatically clamps brollMode to standard_4beat to protect capital.',
    },
  },
];
