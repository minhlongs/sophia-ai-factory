/**
 * guide-prerender-gates-data.ts
 * Ordered 7-Gate Backend Pre-Flight ($0.00) & Render Execution Reference.
 * Layer: seed/guide
 */

import type { GuideBeExecutionGate } from './guide-prerender-types';

export const GUIDE_BE_EXECUTION_GATES: readonly GuideBeExecutionGate[] = [
  {
    step: 1,
    gateName: { vi: 'Gate 1 · Sẵn sàng Workspace & BYOK', en: 'Gate 1 · Workspace & BYOK Readiness' },
    cost: '$0.00',
    sourceRef: 'opc-gate1-readiness.ts',
    guardRule: {
      vi: 'killSwitchReady && voiceByokReady (elevenlabs|fal-ai) && videoByokReady (heygen|d-id|muapi|fal-ai) → 1 khóa FAL_KEY đủ renderReady = true.',
      en: 'killSwitchReady && voiceByokReady (elevenlabs|fal-ai) && videoByokReady (heygen|d-id|muapi|fal-ai) → 1 FAL_KEY satisfies renderReady = true.',
    },
    passState: {
      vi: 'renderReady = true (YouTube & R2 là tùy chọn, chỉ hiện optionalNotices).',
      en: 'renderReady = true (YouTube & R2 optional, shown only in optionalNotices).',
    },
    failCodeAndFix: {
      vi: 'KILL_SWITCH_ACTIVE_OR_UNKNOWN / BYOK_VOICE_MISSING / BYOK_VIDEO_MISSING → mở khóa 1 chạm hoặc dán FAL_KEY tại Settings.',
      en: 'KILL_SWITCH_ACTIVE_OR_UNKNOWN / BYOK_VOICE_MISSING / BYOK_VIDEO_MISSING → unlock 1-click or paste FAL_KEY in Settings.',
    },
  },
  {
    step: 2,
    gateName: { vi: 'Gate 2 · Khóa Mã Affiliate Chính Chủ', en: 'Gate 2 · Creator-Owned Affiliate Code' },
    cost: '$0.00',
    sourceRef: 'niche-video-service.ts & subid-tracker.ts',
    guardRule: {
      vi: 'affiliateCode không được rỗng và không được là "sophia_partner"; tự gắn Sub-ID vào /api/track/[id]?cid=....',
      en: 'affiliateCode cannot be blank or "sophia_partner"; auto-maps network Sub-ID behind /api/track/[id]?cid=....',
    },
    passState: {
      vi: 'Domain B 0% phí nền tảng + link tracking_links 8 ký tự đã tạo.',
      en: '0% fee Domain B locked + 8-char tracking_links URL minted.',
    },
    failCodeAndFix: {
      vi: 'MISSING_CREATOR_AFFILIATE_CODE → lấy mã partner thật qua nút Đăng ký & Lấy Link Kèo.',
      en: 'MISSING_CREATOR_AFFILIATE_CODE → grab your real partner code via the offer signup link.',
    },
  },
  {
    step: 3,
    gateName: { vi: 'Gate 3 · Pháp Lý Đa Quốc Gia Fail-Closed', en: 'Gate 3 · Multi-Jurisdiction Fail-Closed' },
    cost: '$0.00',
    sourceRef: 'jurisdiction-compliance-guard.ts',
    guardRule: {
      vi: 'saas_global mở toàn cầu (FTC); crypto_global chỉ mở US (FTC+CFTC 4.41+15s), EU (MiCA 7&53), JP (FSA); chặn VN, SG, GLOBAL + kiểm Persona niche.',
      en: 'saas_global global (FTC); crypto_global US (FTC+CFTC 4.41+15s), EU (MiCA 7&53), JP (FSA) only; blocks VN, SG, GLOBAL + Persona niche check.',
    },
    passState: {
      vi: 'isAllowed = true + khuyến cáo pháp lý được khóa vào overlaySpec.',
      en: 'isAllowed = true + mandatory regulatory disclaimers locked into overlaySpec.',
    },
    failCodeAndFix: {
      vi: 'VIETNAM_PROMOTIONAL_BAN / SINGAPORE_MAS_PSN08_RETAIL_BAN / JURISDICTION_UNASSESSED_OR_BLOCKED / PERSONA_NICHE_MISMATCH → chọn US/EU/JP và Persona khớp ngách.',
      en: 'VIETNAM_PROMOTIONAL_BAN / SINGAPORE_MAS_PSN08_RETAIL_BAN / JURISDICTION_UNASSESSED_OR_BLOCKED / PERSONA_NICHE_MISMATCH → switch to US/EU/JP and match Persona niche.',
    },
  },
  {
    step: 4,
    gateName: { vi: 'Gate 4 · Miếu Toán 90 Ngày & Ngũ Sự', en: 'Gate 4 · 90-Day Miếu Toán & Ngũ Sự' },
    cost: '$0.00',
    sourceRef: 'mieu-toan-evaluator.ts & niche-video-margin-guard.ts',
    guardRule: {
      vi: 'Chạy trước LLM/ProofCard: tính V_BE = C_video / (0.015 × 0.03 × P_comm_90d × 0.95) và chấm 100 điểm Ngũ Sự.',
      en: 'Runs before LLM/ProofCard: computes V_BE = C_video / (0.015 × 0.03 × P_comm_90d × 0.95) and 100-pt Ngũ Sự.',
    },
    passState: {
      vi: 'GREEN_GO (>= 75đ) mở Motion Pro; YELLOW_PROBE_ONLY (55–74đ) tự ghim standard_4beat.',
      en: 'GREEN_GO (>= 75pt) unlocks Motion Pro; YELLOW_PROBE_ONLY (55–74pt) clamps to standard_4beat.',
    },
    failCodeAndFix: {
      vi: 'MIEU_TOAN_RED_NO_GO (< 55đ, V_BE > 5,000 hoặc mock) → nhập đúng estimatedCommissionUsd hoặc đổi kèo hoa hồng tốt hơn.',
      en: 'MIEU_TOAN_RED_NO_GO (< 55pt, V_BE > 5,000, or mock) → supply accurate estimatedCommissionUsd or choose a stronger offer.',
    },
  },
  {
    step: 5,
    gateName: { vi: 'Gate 5 · Trần Ngân Sách & Capital Ladder', en: 'Gate 5 · Budget Cap & Capital Ladder' },
    cost: '$0.00',
    sourceRef: 'affiliate-budget-defaults.ts & capital-ladder.ts',
    guardRule: {
      vi: 'Trần mặc định 250 cents ($2.50), trần cứng Gate 1 = 2500 cents ($25.00); kèo chưa chứng minh giới hạn tối đa 3 video probe / 72h.',
      en: 'Default cap 250 cents ($2.50), Gate 1 ceiling = 2500 cents ($25.00); unproven offers capped at 3 probe videos / 72h.',
    },
    passState: {
      vi: 'Ngân sách hợp lệ và bậc thang vốn cho phép render.',
      en: 'Budget verified and Capital Ladder slot open.',
    },
    failCodeAndFix: {
      vi: 'BUDGET_CAP_EXCEEDED / TIER_1_5_HYBRID_72H_CAP_REACHED → hạ maxRenderCostCents <= 2500 hoặc chờ đủ 15 clicks / 2 trials / 1 conversion để mở TIER_2.',
      en: 'BUDGET_CAP_EXCEEDED / TIER_1_5_HYBRID_72H_CAP_REACHED → lower cap <= 2500 or hit 15 clicks / 2 trials / 1 conversion for TIER_2.',
    },
  },
  {
    step: 6,
    gateName: { vi: 'Gate 6 · Khóa Mã Băm SHA-256 & Duyệt CEO', en: 'Gate 6 · SHA-256 Lock & CEO Approval' },
    cost: '$0.00',
    sourceRef: 'campaign-approval-guard.ts & render-verify.ts',
    guardRule: {
      vi: 'Đóng băng toàn bộ kịch bản, link affiliate và khuyến cáo pháp lý vào payload_sha256; từ chối ngay nếu bị sửa trộm sau duyệt.',
      en: 'Freezes script, affiliate URL, and compliance disclosures into payload_sha256; rejects post-approval tampering.',
    },
    passState: {
      vi: 'CEO bấm 1-Click Approve & Render MP4 trên Web hoặc @Sophia_Bbot.',
      en: 'CEO taps 1-Click Approve & Render MP4 on Web or @Sophia_Bbot.',
    },
    failCodeAndFix: {
      vi: 'APPROVAL_INVALIDATED_BY_MUTATION / APPROVAL_PAYLOAD_CORRUPT → tạo lại bản duyệt mới trong /video-studio hoặc /dashboard/approvals.',
      en: 'APPROVAL_INVALIDATED_BY_MUTATION / APPROVAL_PAYLOAD_CORRUPT → re-submit approval inside /video-studio or /dashboard/approvals.',
    },
  },
  {
    step: 7,
    gateName: { vi: 'Gate 7 · FAL-RTK + TRIAD-1 + D1 Durable Render', en: 'Gate 7 · FAL-RTK + TRIAD-1 + D1 Durable Render' },
    cost: 'BYOK (~$0.12–$0.68)',
    sourceRef: 'fal-rtk-duration-guard.ts, unified-video-router.ts & /api/campaign-approvals/tick',
    guardRule: {
      vi: 'Ép thời lượng FAL-RTK (generate_audio: false, SHA-256 dedup), định tuyến TRIAD-1 (fal-ai → wavespeed → replicate), chạy tiến trình bền vững D1 mỗi 5s (20s/tick).',
      en: 'Applies FAL-RTK duration/audio clamps (generate_audio: false, SHA-256 dedup), TRIAD-1 routing (fal-ai → wavespeed → replicate), and 5s D1 durable ticks (20s budget).',
    },
    passState: {
      vi: 'state = "published" (nếu đã nối kênh) hoặc state = "rendered" + publish_skipped_no_channel (MP4 sẵn tải ngay).',
      en: 'state = "published" (if channel connected) or state = "rendered" + publish_skipped_no_channel (MP4 ready to download).',
    },
    failCodeAndFix: {
      vi: 'FAL_INSUFFICIENT_BALANCE / AUTH_FAILURE → nạp thêm số dư fal.ai hoặc thêm khóa dự phòng WaveSpeedAI / Replicate.',
      en: 'FAL_INSUFFICIENT_BALANCE / AUTH_FAILURE → top up fal.ai balance or add WaveSpeedAI / Replicate failover keys.',
    },
  },
];
