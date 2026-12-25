/**
 * ZAi Sovereign Command Cockpit Catalog & `/zai-atoz` Mission Synthesizer
 *
 * Pure domain catalog powering the Sovereign Cockpit UI and Partner Thin-Client:
 * 1. 18-Tool Sovereign Arsenal mapped dynamically from `MCP_TOOL_DESCRIPTORS`.
 * 2. 3-Gate x Exit-7 Closed-Loop Blueprint with bilingual money-protection guardrails.
 * 3. Deterministic `/zai-atoz` Mission Command & BYOK Economics Synthesizer with
 *    intermediary/SSRF blocking, Cookie-vs-Trial shield, 10% holdback math, and
 *    shell-escaped Partner Thin-Client commands.
 *
 * Layer: tree (imports sibling modules only, zero side effects)
 * @module tree/mcp-video-agent/zai-sovereign-cockpit-catalog
 */

import type { SophiaMcpToolName } from './mcp-protocol-types';
import { MCP_TOOL_DESCRIPTORS } from './mcp-tool-definitions';
import {
  resolveRequiredScopeForMcpTool,
  type McpPermissionScope,
} from './sovereign-moat/sovereign-mcp-access-guard';

export type ZaiSovereignToolPillar =
  | 'deal_radar_347'
  | 'funnel_script_nle'
  | 'preflight_byok_social'
  | 'prime_geo_distribution'
  | 'reconcile_sovereign_moat';

export type ZaiToolRequiredScope = Exclude<McpPermissionScope, 'mcp:*'>;

export interface ZaiSovereignToolEntry {
  readonly name: SophiaMcpToolName;
  readonly description: string;
  readonly pillar: ZaiSovereignToolPillar;
  readonly requiredScope: ZaiToolRequiredScope;
  readonly sovereignTierOnly: boolean;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly summaryVi: string;
  readonly summaryEn: string;
  readonly samplePromptVi: string;
  readonly samplePromptEn: string;
}

interface ToolCatalogMetadata {
  readonly pillar: ZaiSovereignToolPillar;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly summaryVi: string;
  readonly summaryEn: string;
  readonly samplePromptVi: string;
  readonly samplePromptEn: string;
}

const TOOL_CATALOG_METADATA: Readonly<Record<SophiaMcpToolName, ToolCatalogMetadata>> = {
  sophia_zai_hunt_deals: {
    pillar: 'deal_radar_347',
    titleVi: 'Radar Săn Deal SaaS Trực Tiếp',
    titleEn: 'Direct-Brand SaaS Deal Radar',
    summaryVi:
      'Lọc và xếp hạng chương trình affiliate SaaS trực tiếp theo điểm EV, nhóm mạng FirstPromoter/Rewardful/Tolt/Direct và từ khóa ngách.',
    summaryEn:
      'Filter and rank verified direct-brand SaaS affiliate programs by EV score, direct network (FirstPromoter/Rewardful/Tolt/Direct), and niche query.',
    samplePromptVi:
      'Gọi sophia_zai_hunt_deals với minScore=75, limit=5 để tìm 5 deal SaaS recurring có EV cao nhất hôm nay.',
    samplePromptEn:
      'Call sophia_zai_hunt_deals with minScore=75 and limit=5 to surface the top 5 recurring SaaS deals by EV today.',
  },
  sophia_sync_master_347_policy_ledger: {
    pillar: 'deal_radar_347',
    titleVi: 'Đồng Bộ Sổ Chính Sách 347 Master',
    titleEn: 'Master 347 Policy Ledger Sync',
    summaryVi:
      'Đối chiếu và cập nhật thay đổi hoa hồng, thời hạn cookie và quy tắc quảng cáo của sổ 347 chương trình trực tiếp nhằm phát hiện Policy Drift sớm.',
    summaryEn:
      'Reconcile and sync commission shifts, cookie windows, and ad-policy drift across the Master 347 direct-brand ledger.',
    samplePromptVi:
      'Dùng sophia_sync_master_347_policy_ledger kiểm tra các deal bị lệch cookie hoặc giảm hoa hồng trong 7 ngày qua.',
    samplePromptEn:
      'Run sophia_sync_master_347_policy_ledger to surface any direct-brand deals with cookie or commission drift over the past 7 days.',
  },
  sophia_list_inspiration_workflows: {
    pillar: 'deal_radar_347',
    titleVi: 'Thư Viện 7 Kịch Bản Agent Song Ngữ',
    titleEn: '7 Bilingual Agent Workflow Recipes',
    summaryVi:
      'Trả về 7 mẫu quy trình tự động hóa affiliate video đã kiểm chứng từ săn deal, chấm điểm kịch bản đến xuất timeline và lên lịch.',
    summaryEn:
      'Return 7 curated bilingual agentic affiliate-video workflow blueprints covering deal hunting, script scoring, NLE export, and scheduling.',
    samplePromptVi:
      'Gọi sophia_list_inspiration_workflows với locale="vi" để xem 7 quy trình mẫu sẵn sàng chạy ngay.',
    samplePromptEn:
      'Call sophia_list_inspiration_workflows with locale="en" to inspect all 7 production-ready autonomous blueprints.',
  },
  sophia_plan_1long_3short_funnel: {
    pillar: 'funnel_script_nle',
    titleVi: 'Lập Phễu 1 Video Dài + 3 Video Ngắn',
    titleEn: 'Plan 1-Long + 3-Short Conversion Funnel',
    summaryVi:
      'Sinh kế hoạch 1 video YouTube 16:9 kèm 3 Short 9:16 có góc hook riêng, mã coupon độc quyền và bộ sub_id theo dõi tách bạch.',
    summaryEn:
      'Deterministically generate a 1-Long (16:9) + 3-Short (9:16) affiliate pack with tailored hook angles, vanity coupon hooks, and unique sub_ids.',
    samplePromptVi:
      'Gọi sophia_plan_1long_3short_funnel cho ElevenLabs (https://elevenlabs.io, locale="vi") để xuất 4 slot video kèm sub_id.',
    samplePromptEn:
      'Call sophia_plan_1long_3short_funnel for ElevenLabs (https://elevenlabs.io, locale="en") to emit 4 tracked video slots.',
  },
  sophia_score_video_conversion: {
    pillar: 'funnel_script_nle',
    titleVi: 'Chấm Điểm Chuyển Đổi Kịch Bản (0–99)',
    titleEn: '5-Axis Video Conversion Scorer (0–99)',
    summaryVi:
      'Đánh giá hook 3 giây đầu, bằng chứng giao diện thật, nhịp đọc và độ rõ mã coupon trên 5 trục kèm danh sách auto-fix tức thì.',
    summaryEn:
      'Score opening hook strength, live UI proof, pacing, and coupon CTA clarity on a 0–99 5-axis rubric with instant auto-fixes.',
    samplePromptVi:
      'Chấm điểm kịch bản Short 35 giây bằng sophia_score_video_conversion (hasLiveUiProof=true, locale="vi") và sửa tới khi đạt >= 85/99.',
    samplePromptEn:
      'Score this 35-second Short script via sophia_score_video_conversion (hasLiveUiProof=true, locale="en") and iterate until >= 85/99.',
  },
  sophia_export_fcpxml_110: {
    pillar: 'funnel_script_nle',
    titleVi: 'Xuất Timeline FCPXML 1.10 (Premiere / Resolve)',
    titleEn: 'Export DTD-Valid FCPXML 1.10 Timeline',
    summaryVi:
      'Biến danh sách clip HTTPS, âm thanh thoại và phụ đề có mốc thời gian thành file FCPXML 1.10 chuẩn DTD mở thẳng trên Premiere hoặc DaVinci.',
    summaryEn:
      'Compile HTTPS video clips, voiceover tracks, and timed subtitle cues into DTD-valid FCPXML 1.10 for Adobe Premiere Pro and DaVinci Resolve.',
    samplePromptVi:
      'Gọi sophia_export_fcpxml_110 để xuất timeline dọc 1080x1920 30fps kèm phụ đề cho chiến dịch hiện tại.',
    samplePromptEn:
      'Call sophia_export_fcpxml_110 to export a 1080x1920 30fps vertical timeline with timed captions for the current campaign.',
  },
  sophia_ingest_zai_handoff: {
    pillar: 'funnel_script_nle',
    titleVi: 'Nạp Gói Handoff ZAi Đã Duyệt Exit-7',
    titleEn: 'Ingest Approved ZAi Handoff Bundle',
    summaryVi:
      'Tiếp nhận gói zai.sophia_handoff.v1 có bằng chứng duyệt người thật (humanApprovalProof), chặn mạng trung gian và dựng phễu 1D+3N + HyperFrames 60fps.',
    summaryEn:
      'Ingest a human-approved zai.sophia_handoff.v1 bundle (enforcing direct-brand-only guard) to produce a 1-Long + 3-Short funnel and HyperFrames 60fps spec.',
    samplePromptVi:
      'Gọi sophia_ingest_zai_handoff với gói handoff đã duyệt TTY Exit-7 để khởi tạo trọn bộ phễu video và lịch đăng.',
    samplePromptEn:
      'Invoke sophia_ingest_zai_handoff with the Exit-7 human-approved handoff bundle to assemble the full funnel and publish schedule.',
  },
  sophia_run_vlm_5pass_qa_critic: {
    pillar: 'funnel_script_nle',
    titleVi: 'Thẩm Định Video VLM 5 Vòng Chống Lỗi',
    titleEn: 'VLM 5-Pass Visual & Audio QA Critic',
    summaryVi:
      'Kiểm định chất lượng hình ảnh, độ mượt 60fps, phụ đề không che UI và tiêu chuẩn chống AI slop qua 5 vòng chấm độc lập trước khi xuất bản.',
    summaryEn:
      'Run 5 independent visual/audio critic passes to verify 60fps clarity, caption safe zones, and de-AI realism before publishing.',
    samplePromptVi:
      'Chạy sophia_run_vlm_5pass_qa_critic cho bản render MP4 mới nhất và báo cáo điểm đạt/không đạt theo 5 vòng kiểm định.',
    samplePromptEn:
      'Run sophia_run_vlm_5pass_qa_critic on the latest rendered MP4 and report pass/fail grades across all 5 critic passes.',
  },
  sophia_sign_c2pa_mp4_credentials: {
    pillar: 'funnel_script_nle',
    titleVi: 'Ký Chứng Thực Nguồn Gốc C2PA Cho MP4',
    titleEn: 'Sign C2PA Content Credentials on MP4',
    summaryVi:
      'Gắn manifest C2PA JUMBF chuẩn xác thực nguồn gốc sản xuất vào file MP4 để bảo vệ độ tin cậy kênh trước bộ lọc nền tảng.',
    summaryEn:
      'Attach a cryptographic C2PA JUMBF provenance manifest to rendered MP4 outputs to protect channel trust across short-form platforms.',
    samplePromptVi:
      'Gọi sophia_sign_c2pa_mp4_credentials để ký chứng thực C2PA cho bản dựng MP4 vừa vượt qua VLM QA.',
    samplePromptEn:
      'Call sophia_sign_c2pa_mp4_credentials to sign C2PA provenance metadata on the VLM-approved MP4 asset.',
  },
  sophia_check_byok_balance: {
    pillar: 'preflight_byok_social',
    titleVi: 'Kiểm Tra Số Dư & Hạn Mức Khóa BYOK',
    titleEn: 'Non-Destructive BYOK Balance Probe',
    summaryVi:
      'Kiểm tra tình trạng khóa và hạn mức thực tế của OpenRouter, Fal.ai, ElevenLabs, HeyGen/D-ID trước khi đốt ngân sách render.',
    summaryEn:
      'Probe live key health and remaining credit headroom across OpenRouter, Fal.ai, ElevenLabs, and HeyGen/D-ID before spending render credits.',
    samplePromptVi:
      'Gọi sophia_check_byok_balance để kiểm tra khóa OpenRouter và Fal.ai có đủ ngân sách kèm 10% dự phòng hay không.',
    samplePromptEn:
      'Call sophia_check_byok_balance to confirm OpenRouter and Fal.ai keys have enough credit including the 10% holdback buffer.',
  },
  sophia_check_social_channel_readiness: {
    pillar: 'preflight_byok_social',
    titleVi: 'Kiểm Tra Sẵn Sàng Kênh YouTube / TikTok / Reels',
    titleEn: 'Social Channel Readiness Preflight',
    summaryVi:
      'Xác minh token OAuth, hạn mức đăng bài và cảnh báo chặn kênh trên YouTube Shorts, TikTok và Instagram Reels trước khi chạy chiến dịch.',
    summaryEn:
      'Verify OAuth token health, daily upload quotas, and channel lockouts across YouTube Shorts, TikTok, and Instagram Reels before launch.',
    samplePromptVi:
      'Gọi sophia_check_social_channel_readiness cho YouTube, TikTok và Instagram để phát hiện sớm kênh hết hạn token.',
    samplePromptEn:
      'Call sophia_check_social_channel_readiness for YouTube, TikTok, and Instagram to flag expired tokens before execution.',
  },
  sophia_compute_prime_schedule: {
    pillar: 'prime_geo_distribution',
    titleVi: 'Tính Giờ Vàng 12 Thị Trường (+0m/+32m/+64m)',
    titleEn: '12-Market Buyer Prime-Time Stagger',
    summaryVi:
      'Tính mốc 08:00 / 19:30 theo múi giờ người mua và giãn cách YouTube (+0m), TikTok (+32m), Reels (+64m) chống đánh dấu spam chéo nền tảng.',
    summaryEn:
      'Compute 08:00 / 19:30 local buyer prime-time slots with +0m YouTube, +32m TikTok, and +64m Reels anti-spam staggering.',
    samplePromptVi:
      'Gọi sophia_compute_prime_schedule cho videoLocale="vi" với seedKey chiến dịch hôm nay để chốt 3 mốc ISO.',
    samplePromptEn:
      'Call sophia_compute_prime_schedule for videoLocale="en" with today’s campaign seedKey to lock all 3 ISO publish slots.',
  },
  sophia_execute_marketing_campaign: {
    pillar: 'prime_geo_distribution',
    titleVi: 'Điều Phối Thực Thi Chiến Dịch Đa Kênh',
    titleEn: 'Execute Multi-Channel Video Campaign',
    summaryVi:
      'Khởi chạy quy trình sản xuất và phân phối video affiliate với kiểm soát chế độ định tuyến an toàn và ghi đè sáng tạo có kiểm duyệt.',
    summaryEn:
      'Dispatch an end-to-end affiliate video production and distribution run with safe routing modes and audited creative overrides.',
    samplePromptVi:
      'Gọi sophia_execute_marketing_campaign ở chế độ staged preview cho phễu 4 video đã qua kiểm định.',
    samplePromptEn:
      'Call sophia_execute_marketing_campaign in staged preview mode for the QA-approved 4-video funnel.',
  },
  sophia_compile_geo_seo_pack: {
    pillar: 'prime_geo_distribution',
    titleVi: 'Biên Dịch Gói GEO / AEO & Trang Đánh Giá',
    titleEn: 'Compile GEO / AEO Review & Comparison Pack',
    summaryVi:
      'Sinh cấu trúc trang Review, So sánh đối thủ và Markdown thân thiện AI Search (GEO/AEO) gắn link affiliate trực tiếp không cần Shopify.',
    summaryEn:
      'Compile AI-search-ready Review, Comparison, and Markdown GEO/AEO landing assets linked directly to verified affiliate offers.',
    samplePromptVi:
      'Gọi sophia_compile_geo_seo_pack cho thương hiệu mục tiêu để tạo bộ bài review + so sánh chuẩn GEO song ngữ.',
    samplePromptEn:
      'Call sophia_compile_geo_seo_pack for the target brand to produce bilingual GEO-ready review and comparison assets.',
  },
  sophia_pull_marketing_telemetry: {
    pillar: 'prime_geo_distribution',
    titleVi: 'Kéo Dữ Liệu Telemetry & Chẩn Đoán Nút Thắt',
    titleEn: 'Pull Campaign Telemetry & Bottleneck Diagnosis',
    summaryVi:
      'Thu thập lượt xem, CTR, tỷ lệ giữ chân 3 giây và tự động chẩn đoán nút thắt chuyển đổi trên từng slot video.',
    summaryEn:
      'Fetch views, CTR, 3-second retention, and deterministic conversion bottleneck diagnostics per video slot.',
    samplePromptVi:
      'Gọi sophia_pull_marketing_telemetry cho chiến dịch tuần này để tìm slot có tỷ lệ giữ chân 3 giây dưới chuẩn.',
    samplePromptEn:
      'Call sophia_pull_marketing_telemetry for this week’s campaign to pinpoint slots with below-target 3-second retention.',
  },
  sophia_zai_reconcile_direct_usd: {
    pillar: 'reconcile_sovereign_moat',
    titleVi: 'Đối Soát Hoa Hồng USD Trực Tiếp Với Hãng',
    titleEn: 'Direct-Brand USD Commission Reconciler',
    summaryVi:
      'Kiểm toán chênh lệch giữa doanh thu kỳ vọng và cổng đối tác SaaS (chặn toàn bộ trung gian, payoutHandledBySophia=false) kèm checklist tự rút tiền.',
    summaryEn:
      'Audit expected vs vendor-portal USD commissions (hard-rejecting intermediaries, payoutHandledBySophia=false) with leak diagnostics and self-withdrawal steps.',
    samplePromptVi:
      'Gọi sophia_zai_reconcile_direct_usd so sánh expectedUsd=1200 và reportedPortalUsd=960 trên cổng FirstPromoter.',
    samplePromptEn:
      'Call sophia_zai_reconcile_direct_usd comparing expectedUsd=1200 against reportedPortalUsd=960 on FirstPromoter.',
  },
  sophia_issue_zai_sovereign_lease: {
    pillar: 'reconcile_sovereign_moat',
    titleVi: 'Cấp Chứng Chỉ Lease Ed25519 Sovereign',
    titleEn: 'Issue Ed25519 Sovereign Capability Lease',
    summaryVi:
      'Cấp token lease ngắn hạn ký Ed25519 cho Partner Thin-Client (chỉ hạng ENTERPRISE/MASTER) để xác thực yêu cầu chống phát lại HMAC.',
    summaryEn:
      'Mint short-lived Ed25519-signed capability leases for Partner Thin-Clients (ENTERPRISE/MASTER only) with replay-proof HMAC verification.',
    samplePromptVi:
      'Gọi sophia_issue_zai_sovereign_lease để cấp lease phiên làm việc Ed25519 cho workstation đối tác.',
    samplePromptEn:
      'Call sophia_issue_zai_sovereign_lease to issue a short-lived Ed25519 session lease for the partner workstation.',
  },
  sophia_sync_zai_sovereign_oracle: {
    pillar: 'reconcile_sovereign_moat',
    titleVi: 'Đồng Bộ Tri Thức Sovereign Oracle',
    titleEn: 'Sync Sovereign Oracle Telemetry & Weights',
    summaryVi:
      'Đồng bộ trọng số chuyển đổi và tín hiệu thắng từ mạng lưới Sovereign Oracle (chỉ hạng ENTERPRISE/MASTER) mà không làm lộ dữ liệu riêng tư.',
    summaryEn:
      'Synchronize conversion weights and winning signals with the Sovereign Oracle (ENTERPRISE/MASTER only) without leaking tenant PII.',
    samplePromptVi:
      'Gọi sophia_sync_zai_sovereign_oracle để kéo trọng số hook và định dạng đang thắng trong tháng này.',
    samplePromptEn:
      'Call sophia_sync_zai_sovereign_oracle to pull this month’s top-performing hook and format weights.',
  },
};

/**
 * Dynamically maps every descriptor in `MCP_TOOL_DESCRIPTORS` into the
 * 18-Tool Sovereign Arsenal so length and tool names never drift.
 */
export function buildZaiSovereignToolArsenal(): readonly ZaiSovereignToolEntry[] {
  return MCP_TOOL_DESCRIPTORS.map((descriptor) => {
    const meta = TOOL_CATALOG_METADATA[descriptor.name];
    const requiredScope = resolveRequiredScopeForMcpTool(descriptor.name);
    return {
      name: descriptor.name,
      description: descriptor.description,
      pillar: meta.pillar,
      requiredScope,
      sovereignTierOnly: requiredScope === 'mcp:sovereign_oracle',
      titleVi: meta.titleVi,
      titleEn: meta.titleEn,
      summaryVi: meta.summaryVi,
      summaryEn: meta.summaryEn,
      samplePromptVi: meta.samplePromptVi,
      samplePromptEn: meta.samplePromptEn,
    };
  });
}

export const ZAI_SOVEREIGN_TOOL_ARSENAL: readonly ZaiSovereignToolEntry[] =
  buildZaiSovereignToolArsenal();

export type ZaiThreeGateId =
  | 'gate1_lock'
  | 'gate2_prepare'
  | 'gate3_execute_exit7_publish';

export interface ZaiThreeGateStep {
  readonly id: ZaiThreeGateId;
  readonly stepNumber: 1 | 2 | 3;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly moneyProtectionBadgeVi: string;
  readonly moneyProtectionBadgeEn: string;
  readonly summaryVi: string;
  readonly summaryEn: string;
  readonly guardrailsVi: readonly string[];
  readonly guardrailsEn: readonly string[];
  readonly linkedTools: readonly SophiaMcpToolName[];
}

export const ZAI_THREE_GATE_BLUEPRINT: readonly [
  ZaiThreeGateStep,
  ZaiThreeGateStep,
  ZaiThreeGateStep,
] = [
  {
    id: 'gate1_lock',
    stepNumber: 1,
    titleVi: 'Gate 1 · Khóa Deal Trực Tiếp & Khiên Cookie',
    titleEn: 'Gate 1 · Lock Direct-Brand Deal & Cookie Armor',
    moneyProtectionBadgeVi: 'Khiên Cookie-vs-Trial & Lệch Chính Sách 347',
    moneyProtectionBadgeEn: 'Cookie-vs-Trial Shield & 347 Policy Drift',
    summaryVi:
      'Chốt đúng chương trình SaaS trực tiếp (chặn 100% mạng trung gian), kiểm tra cookie dài hơn thời gian dùng thử hoặc khóa mã coupon độc quyền trước khi viết 1 dòng kịch bản.',
    summaryEn:
      'Lock a verified direct-brand SaaS program (blocking 100% of intermediary networks) and verify cookie window vs free trial or vanity coupon lock before scripting.',
    guardrailsVi: [
      'Chặn cứng 10+ mạng trung gian (PartnerStack, Impact, CJ, ShareASale, ClickBank, Awin, Rakuten, JVZoo, WarriorPlus, Digistore24) và URL nội bộ SSRF.',
      'So sánh cookieDays với freeTrialDays: cảnh báo AT_RISK nếu cookie hết hạn trước khi khách chuyển trả phí mà chưa có mã coupon khóa hoa hồng.',
      'Đối chiếu Sổ Chính Sách 347 để phát hiện sớm cắt giảm tỷ lệ hoa hồng hoặc thay đổi điều khoản quảng cáo.',
    ],
    guardrailsEn: [
      'Hard-block 10+ intermediary networks (PartnerStack, Impact, CJ, ShareASale, ClickBank, Awin, Rakuten, JVZoo, WarriorPlus, Digistore24) and private/localhost SSRF targets.',
      'Compare cookieDays against freeTrialDays: flag AT_RISK whenever cookies expire before paid conversion without a vanity coupon lock.',
      'Cross-check the Master 347 Policy Ledger to catch commission cuts or ad-policy drift before committing budget.',
    ],
    linkedTools: [
      'sophia_zai_hunt_deals',
      'sophia_sync_master_347_policy_ledger',
      'sophia_list_inspiration_workflows',
    ],
  },
  {
    id: 'gate2_prepare',
    stepNumber: 2,
    titleVi: 'Gate 2 · Kiểm Tra Preflight & Khóa Ngân Sách BYOK',
    titleEn: 'Gate 2 · Non-Destructive Preflight & BYOK Budget Lock',
    moneyProtectionBadgeVi: '8 Kiểm Tra Preflight An Toàn & Quỹ Dự Phòng 10%',
    moneyProtectionBadgeEn: '8 Non-Destructive Preflight Probes & 10% Holdback',
    summaryVi:
      'Chạy kiểm tra không phá hủy toàn bộ khóa BYOK, token kênh YouTube/TikTok/Reels và chứng chỉ Sovereign Lease, đồng thời tính chi phí dự toán cộng 10% quỹ dự phòng.',
    summaryEn:
      'Run non-destructive probes across BYOK balances, YouTube/TikTok/Reels channel tokens, and Sovereign Lease health while locking deterministic cost plus a 10% holdback buffer.',
    guardrailsVi: [
      'Kiểm tra số dư khóa OpenRouter, Fal.ai, ElevenLabs, HeyGen/D-ID mà không tạo tác vụ tốn tiền.',
      'Xác nhận kênh YouTube Shorts, TikTok và Instagram Reels còn hạn OAuth và chưa chạm trần đăng bài.',
      'Tự động cộng quỹ dự phòng 10% (holdbackCents) lên tổng chi phí BYOK ước tính để tránh đứt gánh giữa chừng.',
    ],
    guardrailsEn: [
      'Probe OpenRouter, Fal.ai, ElevenLabs, and HeyGen/D-ID balances without triggering billable renders.',
      'Verify YouTube Shorts, TikTok, and Instagram Reels OAuth health and remaining daily publish quota.',
      'Reserve a deterministic 10% holdback buffer (holdbackCents) above base BYOK estimates to prevent mid-run stalls.',
    ],
    linkedTools: [
      'sophia_check_byok_balance',
      'sophia_check_social_channel_readiness',
      'sophia_issue_zai_sovereign_lease',
      'sophia_sync_zai_sovereign_oracle',
    ],
  },
  {
    id: 'gate3_execute_exit7_publish',
    stepNumber: 3,
    titleVi: 'Gate 3 · Dựng 65% Real-UI, Duyệt Exit-7 & Xuất Bản',
    titleEn: 'Gate 3 · 65% Real-UI Render, Exit-7 Human Lock & Publish',
    moneyProtectionBadgeVi: '65% Real-UI 60fps + Khóa Duyệt TTY Exit-7 + Chống Cắt Xén Lanczos',
    moneyProtectionBadgeEn: '65% Real-UI 60fps + Exit-7 Human TTY Lock + Lanczos Shaving Guard',
    summaryVi:
      'Dựng thân video 65% quay giao diện thật 60fps ($0 chi phí AI trên máy local), chấm VLM 5 vòng, bắt buộc người thật xác nhận TTY Exit-7 rồi mới đẩy lịch giờ vàng và đối soát USD trực tiếp.',
    summaryEn:
      'Render 65% Real-UI 60fps body footage ($0 local compute), pass 5-pass VLM QA & C2PA signing, enforce Exit-7 human TTY approval before prime-time publish, and reconcile direct USD.',
    guardrailsVi: [
      'Thân video 65% là màn hình sản phẩm thật 60fps ($0) + 3–7 hook AI chọn lọc, bảo vệ tỉ lệ khung bằng bộ lọc Lanczos chống cắt xén.',
      'Khóa duyệt người thật Exit-7 trên TTY (humanApprovalProof) là điều kiện bắt buộc trước khi push-sophia hoặc xuất bản tự động.',
      'Gắn chữ ký C2PA, giãn lịch +0m/+32m/+64m theo múi giờ người mua và đối soát chênh lệch USD trực tiếp trên cổng hãng.',
    ],
    guardrailsEn: [
      'Keep 65% of runtime as genuine 60fps Real-UI capture ($0 compute) paired with 3–7 targeted AI hooks and Lanczos framing protection.',
      'Require explicit human Exit-7 TTY approval (humanApprovalProof) before push-sophia or any automated publish action.',
      'Sign C2PA provenance, stagger buyer prime-time slots (+0m/+32m/+64m), and reconcile direct vendor USD variance.',
    ],
    linkedTools: [
      'sophia_plan_1long_3short_funnel',
      'sophia_score_video_conversion',
      'sophia_ingest_zai_handoff',
      'sophia_run_vlm_5pass_qa_critic',
      'sophia_sign_c2pa_mp4_credentials',
      'sophia_export_fcpxml_110',
      'sophia_compute_prime_schedule',
      'sophia_execute_marketing_campaign',
      'sophia_compile_geo_seo_pack',
      'sophia_pull_marketing_telemetry',
      'sophia_zai_reconcile_direct_usd',
    ],
  },
];

export type ZaiProductionTier =
  | 'lean_1key_fal'
  | 'standard_deai_hybrid'
  | 'flagship_pro_kling4_v4';

export type ZaiPublishPolicy =
  | 'pack_only'
  | 'staged_1tap_preview'
  | 'preauthorized_vlm_grade_a';

export type ZaiCookieArmorStatus =
  | 'SAFE'
  | 'COUPON_LOCK_PROTECTED'
  | 'AT_RISK'
  | 'UNVERIFIED';

export interface SynthesizeZaiAtozMissionInput {
  readonly targetDomain: string;
  readonly brandName?: string;
  readonly commissionRatePct?: number | null;
  readonly isRecurring?: boolean;
  readonly cookieDays?: number | null;
  readonly freeTrialDays?: number | null;
  readonly baseEvUsd?: number | null;
  readonly hasPolicyDrift?: boolean;
  readonly policyDriftSummaryVi?: string | null;
  readonly policyDriftSummaryEn?: string | null;
  readonly affiliateCode?: string;
  readonly vanityCoupon?: string;
  readonly waiveCoupon?: boolean;
  readonly locale: 'vi' | 'en';
  readonly marketCountry?: string;
  readonly hookCount?: number;
  readonly productionTier?: ZaiProductionTier;
  readonly publishPolicy?: ZaiPublishPolicy;
}

export interface ZaiAtozMissionEconomics {
  readonly productionTier: ZaiProductionTier;
  readonly realUiBodyRatioPct: 65;
  readonly clampedHookCount: number;
  readonly baseCents: number;
  readonly holdbackCents: number;
  readonly totalBufferedCents: number;
  readonly baseUsd: number;
  readonly holdbackUsd: number;
  readonly totalBufferedUsd: number;
}

export interface ZaiAtozMissionSynthesis {
  readonly cleanDomain: string;
  readonly brandLabel: string;
  readonly locale: 'vi' | 'en';
  readonly marketCountry: string;
  readonly productionTier: ZaiProductionTier;
  readonly publishPolicy: ZaiPublishPolicy;
  readonly intermediaryBlocked: boolean;
  readonly blockReasonVi: string | null;
  readonly blockReasonEn: string | null;
  readonly cookieArmorStatus: ZaiCookieArmorStatus;
  readonly cookieArmorDetailVi: string;
  readonly cookieArmorDetailEn: string;
  readonly hasPolicyDrift: boolean;
  readonly policyDriftSummaryVi: string | null;
  readonly policyDriftSummaryEn: string | null;
  readonly economics: ZaiAtozMissionEconomics;
  readonly terminalAtozCommand: string;
  readonly claudeSlashCommand: string;
  readonly agentMcpPrompt: string;
}

const BANNED_INTERMEDIARY_LABELS: ReadonlySet<string> = new Set([
  'partnerstack',
  'impact',
  'cj',
  'shareasale',
  'clickbank',
  'awin',
  'awin1',
  'rakuten',
  'jvzoo',
  'warriorplus',
  'digistore24',
]);

const TIER_COST_FORMULA: Readonly<
  Record<ZaiProductionTier, { readonly baseFixedCents: number; readonly perHookCents: number }>
> = {
  lean_1key_fal: { baseFixedCents: 19, perHookCents: 14 },
  standard_deai_hybrid: { baseFixedCents: 35, perHookCents: 28 },
  flagship_pro_kling4_v4: { baseFixedCents: 78, perHookCents: 52 },
};

function shellSingleQuote(value: string): string {
  const sanitized = value.replace(/[\r\n\0]+/g, '');
  return `'${sanitized.replace(/'/g, `'\\''`)}'`;
}

function stripControlChars(value: string): string {
  return value.replace(/[\r\n\t\0]+/g, ' ').trim();
}

function normalizeTargetDomain(rawDomain: string): string {
  const trimmed = rawDomain.replace(/[\r\n\0]+/g, '').trim();
  if (!trimmed) return '';

  let candidate = trimmed;
  try {
    const withScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    candidate = parsed.hostname;
  } catch {
    candidate = trimmed
      .replace(/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//, '')
      .split(/[/?#]/)[0] ?? '';
    candidate = candidate.replace(/:\d+$/, '');
  }

  return candidate.toLowerCase().replace(/^www\./, '').replace(/\.+$/, '');
}

function isPrivateOrLocalHost(host: string): boolean {
  if (!host) return true;
  const unbracketed = host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;
  if (
    unbracketed === 'localhost' ||
    unbracketed.endsWith('.localhost') ||
    unbracketed.endsWith('.local') ||
    unbracketed === '0.0.0.0' ||
    unbracketed === '::1' ||
    unbracketed === '::'
  ) {
    return true;
  }

  const ipv4Match = unbracketed.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  if (unbracketed.includes(':')) {
    const lower = unbracketed.toLowerCase();
    if (
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80') ||
      lower.startsWith('::ffff:')
    ) {
      return true;
    }
  }

  return false;
}

function detectBlockedDomain(cleanDomain: string): {
  readonly blocked: boolean;
  readonly reasonVi: string | null;
  readonly reasonEn: string | null;
} {
  if (!cleanDomain) {
    return {
      blocked: true,
      reasonVi: 'Thiếu tên miền SaaS mục tiêu hợp lệ.',
      reasonEn: 'Missing a valid target SaaS domain.',
    };
  }

  if (isPrivateOrLocalHost(cleanDomain)) {
    return {
      blocked: true,
      reasonVi: `Chặn tên miền nội bộ / localhost (${cleanDomain}) theo chính sách chống SSRF.`,
      reasonEn: `Blocked localhost or private network host (${cleanDomain}) under SSRF protection.`,
    };
  }

  const labels = cleanDomain.split('.').filter(Boolean);
  const matchedIntermediary = labels.find((label) => BANNED_INTERMEDIARY_LABELS.has(label));
  if (matchedIntermediary) {
    return {
      blocked: true,
      reasonVi: `Chặn mạng affiliate trung gian (${matchedIntermediary}). Sophia ZAi chỉ chạy chương trình SaaS trực tiếp (Direct / FirstPromoter / Rewardful / Tolt / PromoteKit).`,
      reasonEn: `Blocked intermediary affiliate network (${matchedIntermediary}). Sophia ZAi enforces direct-brand SaaS programs only (Direct / FirstPromoter / Rewardful / Tolt / PromoteKit).`,
    };
  }

  return { blocked: false, reasonVi: null, reasonEn: null };
}

function evaluateCookieArmor(
  cookieDays: number | null | undefined,
  freeTrialDays: number | null | undefined,
  vanityCoupon: string | undefined,
): {
  readonly status: ZaiCookieArmorStatus;
  readonly detailVi: string;
  readonly detailEn: string;
} {
  const cleanCookie =
    typeof cookieDays === 'number' && Number.isFinite(cookieDays) && cookieDays >= 0
      ? cookieDays
      : null;
  const cleanTrial =
    typeof freeTrialDays === 'number' && Number.isFinite(freeTrialDays) && freeTrialDays >= 0
      ? freeTrialDays
      : null;
  const cleanCoupon = vanityCoupon?.trim() ?? '';
  const hasCoupon = cleanCoupon.length > 0;

  if (cleanCookie === null) {
    return {
      status: 'UNVERIFIED',
      detailVi: 'Chưa xác minh số ngày cookie. Hãy kiểm tra trang đối tác trước khi chạy.',
      detailEn: 'Cookie window is unverified. Confirm partner terms before launching.',
    };
  }

  const expiresDuringTrial =
    cleanCookie <= 0 || (cleanTrial !== null && cleanCookie <= cleanTrial);

  if (expiresDuringTrial) {
    if (hasCoupon) {
      return {
        status: 'COUPON_LOCK_PROTECTED',
        detailVi: `Cookie ${cleanCookie} ngày <= dùng thử ${cleanTrial ?? 0} ngày, đã khóa bảo vệ bằng mã coupon ${cleanCoupon}.`,
        detailEn: `${cleanCookie}-day cookie <= ${cleanTrial ?? 0}-day free trial, protected via vanity coupon lock (${cleanCoupon}).`,
      };
    }
    return {
      status: 'AT_RISK',
      detailVi: `Rủi ro mất hoa hồng: cookie ${cleanCookie} ngày <= dùng thử ${cleanTrial ?? 0} ngày và chưa gắn mã coupon độc quyền.`,
      detailEn: `Commission leak risk: ${cleanCookie}-day cookie <= ${cleanTrial ?? 0}-day free trial with no vanity coupon lock.`,
    };
  }

  return {
    status: 'SAFE',
    detailVi:
      cleanTrial !== null
        ? `An toàn: cookie ${cleanCookie} ngày dài hơn dùng thử ${cleanTrial} ngày.`
        : `An toàn: cửa sổ cookie ${cleanCookie} ngày đã xác minh.`,
    detailEn:
      cleanTrial !== null
        ? `Safe: ${cleanCookie}-day cookie outlasts the ${cleanTrial}-day free trial.`
        : `Safe: verified ${cleanCookie}-day attribution cookie window.`,
  };
}

function computeMissionEconomics(
  productionTier: ZaiProductionTier,
  hookCount: number | undefined,
): ZaiAtozMissionEconomics {
  const rawHooks =
    typeof hookCount === 'number' && Number.isFinite(hookCount) ? Math.round(hookCount) : 5;
  const clampedHookCount = Math.min(7, Math.max(3, rawHooks));
  const formula = TIER_COST_FORMULA[productionTier];
  const baseCents = formula.baseFixedCents + formula.perHookCents * clampedHookCount;
  const holdbackCents = Math.ceil(baseCents * 0.1);
  const totalBufferedCents = baseCents + holdbackCents;

  return {
    productionTier,
    realUiBodyRatioPct: 65,
    clampedHookCount,
    baseCents,
    holdbackCents,
    totalBufferedCents,
    baseUsd: Number((baseCents / 100).toFixed(2)),
    holdbackUsd: Number((holdbackCents / 100).toFixed(2)),
    totalBufferedUsd: Number((totalBufferedCents / 100).toFixed(2)),
  };
}

function normalizeCountryCode(rawCountry: string | undefined, locale: 'vi' | 'en'): string {
  const cleaned = (rawCountry ?? '').replace(/[^a-zA-Z]/g, '').toUpperCase();
  if (cleaned.length === 2) return cleaned;
  return locale === 'vi' ? 'VN' : 'US';
}

function buildBrandLabel(cleanDomain: string, brandName: string | undefined): string {
  const cleanedBrand = brandName ? stripControlChars(brandName) : '';
  if (cleanedBrand) return cleanedBrand;
  if (!cleanDomain) return 'Target SaaS';
  const rootLabel = cleanDomain.split('.')[0] ?? cleanDomain;
  return rootLabel.charAt(0).toUpperCase() + rootLabel.slice(1);
}

function buildTerminalAtozCommand(params: {
  readonly blocked: boolean;
  readonly blockReason: string | null;
  readonly cleanDomain: string;
  readonly locale: 'vi' | 'en';
  readonly marketCountry: string;
  readonly productionTier: ZaiProductionTier;
  readonly publishPolicy: ZaiPublishPolicy;
  readonly clampedHookCount: number;
  readonly affiliateCode: string;
  readonly vanityCoupon: string;
  readonly waiveCoupon: boolean;
}): string {
  if (params.blocked) {
    return `# BLOCKED: ${stripControlChars(params.blockReason ?? 'Target domain blocked')}`;
  }

  const lockFlags = [
    `--domain ${shellSingleQuote(params.cleanDomain || 'example.com')}`,
    `--locale ${shellSingleQuote(params.locale)}`,
    `--country ${shellSingleQuote(params.marketCountry)}`,
    `--tier ${shellSingleQuote(params.productionTier)}`,
    `--hooks ${params.clampedHookCount}`,
    `--publish-policy ${shellSingleQuote(params.publishPolicy)}`,
  ];
  if (params.affiliateCode) {
    lockFlags.push(`--affiliate-code ${shellSingleQuote(params.affiliateCode)}`);
  }
  if (params.vanityCoupon) {
    lockFlags.push(`--coupon ${shellSingleQuote(params.vanityCoupon)}`);
  } else if (params.waiveCoupon) {
    lockFlags.push('--waive-coupon');
  }

  return [
    `node ./bin/zai-partner.mjs atoz lock-and-plan ${lockFlags.join(' ')}`,
    'node ./bin/zai-partner.mjs atoz approve --draft-id latest',
    'node ./bin/zai-partner.mjs atoz push-sophia --draft-id latest',
  ].join('\n');
}

function buildAgentMcpPrompt(params: {
  readonly locale: 'vi' | 'en';
  readonly brandLabel: string;
  readonly cleanDomain: string;
  readonly marketCountry: string;
  readonly commissionRatePct: number | null | undefined;
  readonly isRecurring: boolean | undefined;
  readonly vanityCoupon: string;
  readonly totalBufferedUsd: number;
}): string {
  const hasCommission =
    typeof params.commissionRatePct === 'number' && Number.isFinite(params.commissionRatePct);
  const commissionNote = hasCommission
    ? `${params.commissionRatePct}%${params.isRecurring ? ' recurring' : ''}`
    : params.locale === 'vi'
      ? 'tỷ lệ đã xác minh'
      : 'verified commission';
  const productUrl = params.cleanDomain ? `https://${params.cleanDomain}` : 'https://example.com';

  if (params.locale === 'vi') {
    const couponPart = params.vanityCoupon
      ? `kèm mã coupon ${params.vanityCoupon}`
      : 'kèm liên kết tracking trực tiếp';
    return `Chạy nhiệm vụ /zai-atoz cho ${params.brandLabel} (${productUrl}, hoa hồng ${commissionNote}, thị trường ${params.marketCountry}, dự toán BYOK $${params.totalBufferedUsd.toFixed(2)} gồm 10% dự phòng): (1) gọi sophia_check_byok_balance kiểm tra số dư khóa BYOK, (2) gọi sophia_check_social_channel_readiness xác minh kênh YouTube/TikTok/Reels, (3) gọi sophia_plan_1long_3short_funnel (locale="vi", productUrl="${productUrl}") dựng phễu 1 Dài + 3 Ngắn ${couponPart}, (4) gọi sophia_score_video_conversion (hasLiveUiProof=true) chấm điểm và tự sửa tới >= 85/99, và (5) gọi sophia_compute_prime_schedule chốt lịch đăng giờ vàng ${params.marketCountry}.`;
  }

  const couponPart = params.vanityCoupon
    ? `with vanity coupon ${params.vanityCoupon}`
    : 'with direct tracked affiliate links';
  return `Execute /zai-atoz mission for ${params.brandLabel} (${productUrl}, ${commissionNote}, market ${params.marketCountry}, buffered BYOK estimate $${params.totalBufferedUsd.toFixed(2)} incl. 10% holdback): (1) call sophia_check_byok_balance to verify BYOK credit headroom, (2) call sophia_check_social_channel_readiness to verify YouTube/TikTok/Reels OAuth readiness, (3) call sophia_plan_1long_3short_funnel (locale="en", productUrl="${productUrl}") to build the 1-Long + 3-Short funnel ${couponPart}, (4) call sophia_score_video_conversion (hasLiveUiProof=true) and iterate until >= 85/99, and (5) call sophia_compute_prime_schedule to lock ${params.marketCountry} buyer prime-time slots.`;
}

/**
 * Pure deterministic synthesizer for the `/zai-atoz` mission panel:
 * validates direct-brand domain rules, evaluates Cookie-vs-Trial armor,
 * calculates BYOK + 10% holdback economics, and emits shell-safe commands.
 */
export function synthesizeZaiAtozMission(
  input: SynthesizeZaiAtozMissionInput,
): ZaiAtozMissionSynthesis {
  const locale = input.locale;
  const productionTier: ZaiProductionTier = input.productionTier ?? 'standard_deai_hybrid';
  const publishPolicy: ZaiPublishPolicy = input.publishPolicy ?? 'staged_1tap_preview';
  const marketCountry = normalizeCountryCode(input.marketCountry, locale);
  const cleanDomain = normalizeTargetDomain(input.targetDomain);
  const brandLabel = buildBrandLabel(cleanDomain, input.brandName);
  const domainCheck = detectBlockedDomain(cleanDomain);
  const cookieArmor = evaluateCookieArmor(
    input.cookieDays,
    input.freeTrialDays,
    input.vanityCoupon,
  );
  const economics = computeMissionEconomics(productionTier, input.hookCount);

  const cleanAffCode = input.affiliateCode ? stripControlChars(input.affiliateCode) : '';
  const cleanCoupon = input.vanityCoupon ? stripControlChars(input.vanityCoupon) : '';

  const terminalAtozCommand = buildTerminalAtozCommand({
    blocked: domainCheck.blocked,
    blockReason: locale === 'vi' ? domainCheck.reasonVi : domainCheck.reasonEn,
    cleanDomain,
    locale,
    marketCountry,
    productionTier,
    publishPolicy,
    clampedHookCount: economics.clampedHookCount,
    affiliateCode: cleanAffCode,
    vanityCoupon: cleanCoupon,
    waiveCoupon: Boolean(input.waiveCoupon),
  });

  const slashDomainToken = /^[a-z0-9.-]+$/i.test(cleanDomain)
    ? cleanDomain
    : shellSingleQuote(cleanDomain || 'example.com');
  const claudeSlashCommand = `/zai-atoz ${slashDomainToken} --locale ${locale} --country ${marketCountry}`;

  const agentMcpPrompt = buildAgentMcpPrompt({
    locale,
    brandLabel,
    cleanDomain,
    marketCountry,
    commissionRatePct: input.commissionRatePct,
    isRecurring: input.isRecurring,
    vanityCoupon: cleanCoupon,
    totalBufferedUsd: economics.totalBufferedUsd,
  });

  return {
    cleanDomain,
    brandLabel,
    locale,
    marketCountry,
    productionTier,
    publishPolicy,
    intermediaryBlocked: domainCheck.blocked,
    blockReasonVi: domainCheck.reasonVi,
    blockReasonEn: domainCheck.reasonEn,
    cookieArmorStatus: cookieArmor.status,
    cookieArmorDetailVi: cookieArmor.detailVi,
    cookieArmorDetailEn: cookieArmor.detailEn,
    hasPolicyDrift: Boolean(input.hasPolicyDrift),
    policyDriftSummaryVi: input.policyDriftSummaryVi ?? null,
    policyDriftSummaryEn: input.policyDriftSummaryEn ?? null,
    economics,
    terminalAtozCommand,
    claudeSlashCommand,
    agentMcpPrompt,
  };
}
