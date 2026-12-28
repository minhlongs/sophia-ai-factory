'use client';

/**
 * VIP MASTER Bilingual Playbook: Claude Code × ZAi CLI × Sophia Cloud MCP
 *
 * Strictly obeys Zen Design OS V2.1.0 (DS-MKT-01):
 * - Zero raw hex/rgb/hsl colors (semantic design tokens only)
 * - Google Sans Flex for UI/headings/body (Vietnamese leading-relaxed)
 * - JetBrains Mono strictly for CLI commands, JSON snippets, file paths, and tool names
 * - WCAG 2.2 AA >= 44px touch targets with inline role="alert" clipboard fallback
 *
 * @module app/[locale]/guide/guide-claude-code-zai-playbook
 */

import React, { useState } from 'react';
import {
  Check,
  Copy,
  ShieldCheck,
  Terminal,
  Workflow,
} from 'lucide-react';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import { MCP_ENDPOINT_URL } from '@/tree/mcp-video-agent';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

export interface GuideClaudeCodeZaiPlaybookProps {
  readonly locale: 'vi' | 'en';
}

interface PlaybookStep {
  readonly id: string;
  readonly stepNumber: string;
  readonly badgeVi: string;
  readonly badgeEn: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly summaryVi: string;
  readonly summaryEn: string;
  readonly commandLabelVi: string;
  readonly commandLabelEn: string;
  readonly commands: string;
  readonly checklistVi: readonly string[];
  readonly checklistEn: readonly string[];
}

const PLAYBOOK_STEPS: readonly PlaybookStep[] = [
  {
    id: 'step-1-setup',
    stepNumber: '01',
    badgeVi: 'Dual-Track Setup · OSS Apache-2.0 & Turnkey ZAi',
    badgeEn: 'Dual-Track Setup · Apache-2.0 OSS & Turnkey ZAi',
    titleVi: 'Bước 1: Cài Đặt 2 Lộ Trình (Track 1 OSS BYOC & Track 2 Turnkey Handover)',
    titleEn: 'Step 1: Dual-Track Setup (Track 1 Apache-2.0 OSS BYOC & Track 2 Turnkey Handover)',
    summaryVi:
      `Track 1 (Apache-2.0, $0): clone kho công khai sophia-ai-factory, nạp 1-Key $10 FAL_KEY (chạy độc lập 100% với BasicLocalStrategy) và gắn ${COUNTS.sophiaCloudMcpTools} tool Sophia Cloud /api/mcp — tùy chọn thêm ZAI_MCP_ENDPOINT + ZAI_MCP_KEY để kích hoạt RemoteZAiMcpAdapter (zai_compile_viral_pack HMAC-SHA256, tự động lùi về BasicLocalStrategy sau 4500ms). Track 2 (Turnkey MASTER Self-Install 5 phút): chạy 1 lệnh curl tự cài ~/.zai/bin/zai + ~/.zai/.env (chmod 600: ZAI_SOPHIA_API_KEY, FAL_KEY, OPENROUTER_API_KEY), gắn ${COUNTS.zaiLocalMcpTools} tool zai-local stdio (hỗ trợ ${COUNTS.zaiCoreProfileMcpTools}-Core Profile) + ${COUNTS.zaiCliTopCommands} lệnh ZAi CLI và mở Màn Hình Đơn Terminal.app War-Room (Trái 56% Claude + Phải 44% Radar 10Hz + Option+A duyệt Exit-7).`,
    summaryEn:
      `Track 1 (Apache-2.0, $0): clone the public sophia-ai-factory repo, configure 1-Key $10 FAL_KEY (runs 100% standalone via BasicLocalStrategy), and attach the ${COUNTS.sophiaCloudMcpTools} Sophia Cloud /api/mcp tools — optionally set ZAI_MCP_ENDPOINT + ZAI_MCP_KEY in .env.local to enable RemoteZAiMcpAdapter (zai_compile_viral_pack HMAC-SHA256 with 4500ms graceful fallback to BasicLocalStrategy). Track 2 (5-Minute Turnkey MASTER Self-Install): run 1 curl command to install ~/.zai/bin/zai + ~/.zai/.env (chmod 600: ZAI_SOPHIA_API_KEY, FAL_KEY, OPENROUTER_API_KEY), attach all ${COUNTS.zaiLocalMcpTools} zai-local stdio MCP tools (${COUNTS.zaiCoreProfileMcpTools}-Core profile supported) + ${COUNTS.zaiCliTopCommands} ZAi CLI commands, and launch the Single-Screen Terminal.app War-Room (Left 56% Claude + Right 44% 10Hz Radar + Option+A Exit-7 approval).`,
    commandLabelVi: 'Lệnh cài đặt Dual-Track (Track 1 OSS & Track 2 5-Minute MASTER Self-Install)',
    commandLabelEn: 'Dual-Track Setup Commands (Track 1 OSS & Track 2 5-Minute MASTER Self-Install)',
    commands: [
      '# Track 1 · Community Open-Source (Apache-2.0, $0 BYOC)',
      'git clone https://github.com/minhlongs/sophia-ai-factory.git',
      '# Set FAL_KEY (1-Key $10) + optional ZAI_MCP_ENDPOINT & ZAI_MCP_KEY in .env.local',
      `claude mcp add --transport http sophia-video-affiliate ${MCP_ENDPOINT_URL} --header "Authorization: Bearer YOUR_SOPHIA_API_KEY"`,
      '',
      '# Track 2 · 5-Minute MASTER Self-Install & Single-Screen War-Room (macOS: brew install node ffmpeg tmux)',
      'curl -fsSL https://aff.mekongmind.com/api/zai/install -H "Authorization: Bearer YOUR_SOPHIA_API_KEY" | bash',
      '# Verify ~/.zai/.env (chmod 600): ZAI_SOPHIA_API_KEY, FAL_KEY, OPENROUTER_API_KEY',
      'chmod 600 ~/.zai/.env && ~/.zai/bin/zai doctor',
      'ZAI_MCP_TOOLS_PROFILE=core claude mcp add --transport stdio zai-local -- ~/.zai/bin/zai mcp',
      '~/.zai/bin/zai cockpit --profile <your_handle>',
    ].join('\n'),
    checklistVi: [
      `Track 1 (OSS $0): Chạy độc lập với 1-Key $10 FAL_KEY + BasicLocalStrategy (storyboard 9:16 1-hook) + ${COUNTS.sophiaCloudMcpTools} tool Sophia Cloud /api/mcp HTTP; nâng cấp hộp đen từ xa tùy chọn qua ZAI_MCP_ENDPOINT + ZAI_MCP_KEY (RemoteZAiMcpAdapter, fallback 4500ms).`,
      `Track 2 (5-Minute MASTER Self-Install): ${COUNTS.zaiCliTopCommands} lệnh ZAi CLI (gồm zai atoz 3-Gate lock -> prepare -> execute & ${COUNTS.zaiMktSubcommands} lệnh zai mkt) + ${COUNTS.zaiLocalMcpTools} tool zai-local stdio MCP (ZAI_MCP_TOOLS_PROFILE=core ${COUNTS.zaiCoreProfileMcpTools}-Core cắt >= 55% byte ngữ cảnh tools/list) + ${COUNTS.sophiaCloudMcpTools} tool Sophia Cloud MCP = ${COUNTS.dualTotalMcpTools} Dual MCP Tools; macOS cần brew install node ffmpeg tmux + ~/.zai/.env (chmod 600: ZAI_SOPHIA_API_KEY, FAL_KEY, OPENROUTER_API_KEY); kiểm tra qua zai doctor, zai audit --json, zai guard doctor --json, zai sentinel sweep --json (Safety Shield v3 95.5%).`,
      'Màn Hình Đơn Terminal.app War-Room: chạy ~/.zai/bin/zai cockpit --profile <your_handle> (/bin/zsh -f, SANDBOX:HERMETIC, không rò rỉ biến môi trường chéo) với tmux Trái 56% Claude Brain (/zai-atoz) + Phải 44% Radar 10Hz — phím tắt Option+←/→ chuyển khung, Option+A duyệt Exit-7, Option+Q thoát gọn, kéo chuột trong từng khung để tự copy thẳng vào Clipboard macOS (Cmd+V) không vượt đường chia khung, Option+C sao chép nguyên khung (nối dòng tự động) chỉ 1 chạm, Option+M bật/tắt chuột hoặc giữ Fn+Option khi kéo để chọn khối Terminal.app gốc, và tự đồng bộ 4K UHD (1 Dài + 3 Ngắn) về Web UI.',
    ],
    checklistEn: [
      `Track 1 (OSS $0): Runs 100% standalone with 1-Key $10 FAL_KEY + BasicLocalStrategy (local 9:16 1-hook storyboard) + ${COUNTS.sophiaCloudMcpTools} Sophia Cloud /api/mcp HTTP tools; optional remote black-box upgrade via ZAI_MCP_ENDPOINT + ZAI_MCP_KEY (RemoteZAiMcpAdapter with 4500ms graceful fallback).`,
      `Track 2 (5-Minute MASTER Self-Install): ${COUNTS.zaiCliTopCommands} ZAi CLI commands (including zai atoz 3-Gate lock -> prepare -> execute & ${COUNTS.zaiMktSubcommands} zai mkt subcommands) + ${COUNTS.zaiLocalMcpTools} zai-local stdio MCP tools (ZAI_MCP_TOOLS_PROFILE=core ${COUNTS.zaiCoreProfileMcpTools}-Core profile trims tools/list context bytes by >= 55%) + ${COUNTS.sophiaCloudMcpTools} Sophia Cloud /api/mcp tools = ${COUNTS.dualTotalMcpTools} Dual Local/Cloud MCP Tools total; macOS requires brew install node ffmpeg tmux + ~/.zai/.env (chmod 600: ZAI_SOPHIA_API_KEY, FAL_KEY, OPENROUTER_API_KEY); verify via zai doctor, zai audit --json, zai guard doctor --json, and zai sentinel sweep --json (Safety Shield v3 95.5%).`,
      'Single-Screen Terminal.app War-Room: run ~/.zai/bin/zai cockpit --profile <your_handle> (/bin/zsh -f, SANDBOX:HERMETIC, zero cross-harness env leakage) with tmux Left 56% Claude Brain (/zai-atoz) + Right 44% 10Hz Radar — shortcuts Option+←/→ switch panes, Option+A approve Exit-7, Option+Q exit cleanly, Drag-to-Copy (Cmd+V) inside either pane without crossing the split border, Option+C whole-pane joined copy in 1 tap, Option+M toggle mouse reporting or hold Fn+Option while dragging for native Terminal.app rectangular block selection, and auto-sync 4K UHD (1 Long + 3 Short) to Web UI.',
    ],
  },
  {
    id: 'step-2-scan',
    stepNumber: '02',
    badgeVi: 'Direct-Brand Only · Buyer-Intent GEO Traffic',
    badgeEn: 'Direct-Brand Only · Buyer-Intent GEO Traffic',
    titleVi: 'Bước 2: Quét Trực Tiếp Hãng SaaS, Lọc EV Cao & Biên Dịch GEO Traffic',
    titleEn: 'Step 2: Live Direct-Brand SaaS Scanning, High-EV Filtering & Buyer-Intent GEO Traffic',
    summaryVi:
      'Quét sống chương trình đối tác trực tiếp của hãng SaaS (direct, firstpromoter, rewardful, tolt, promotekit) và chạy zai traffic (matrix | urls | top) để biên dịch cụm truy vấn mua hàng + URL GEO Hub không cần Shopify. Mọi sàn trung gian (PartnerStack, Impact, CJ, ShareASale, Awin, ClickBank...) đều bị chặn cứng.',
    summaryEn:
      'Scan live direct-brand SaaS partner programs (direct, firstpromoter, rewardful, tolt, promotekit) and run zai traffic (matrix | urls | top) to compile buyer-intent clusters + Zero-Shopify GEO Hub URLs. All intermediary marketplaces (PartnerStack, Impact, CJ, ShareASale, Awin, ClickBank, etc.) are hard-rejected.',
    commandLabelVi: 'Lệnh quét kèo SaaS trực tiếp & biên dịch Buyer-Intent GEO Traffic',
    commandLabelEn: 'Live Direct-Brand Scan & Buyer-Intent GEO Traffic Commands',
    commands: [
      'zai scan --direct-only',
      'zai deals list --min-score 70',
      'zai deals inspect pictory',
      'zai deals compare pictory elevenlabs',
      'zai traffic matrix --target pictory --json',
      'zai traffic urls --target pictory',
      'zai traffic top --limit 5',
      'zai sentinel sweep --json',
    ].join('\n'),
    checklistVi: [
      'Chỉ chấp nhận 5 hạ tầng đối tác trực tiếp: direct, firstpromoter, rewardful, tolt, promotekit.',
      'Biên dịch sẵn cụm Buyer-Intent EN+VI và liên kết trực tiếp tới 4 tuyến GEO Hub (/review, /compare, /best, /deals) không cần Shopify.',
    ],
    checklistEn: [
      'Only 5 direct-brand infrastructures pass: direct, firstpromoter, rewardful, tolt, promotekit.',
      'Compiles EN+VI buyer-intent clusters and maps directly to all 4 Zero-Shopify Dual-Read GEO Hub routes (/review, /compare, /best, /deals).',
    ],
  },
  {
    id: 'step-3-approval',
    stepNumber: '03',
    badgeVi: 'Exit-7 Human Terminal · 5-Phase NDJSON Orchestrate',
    badgeEn: 'Exit-7 Human Terminal · 5-Phase NDJSON Orchestrate',
    titleVi: 'Bước 3: Chạy 8-Agent Harness, 5-Phase Orchestrate & Ký Duyệt Exit-7 Thủ Công',
    titleEn: 'Step 3: 8-Agent Harness, 5-Phase Orchestrate & Exit-7 Human Terminal Approval',
    summaryVi:
      'Chạy zai orchestrate (5 pha NDJSON) và bộ 8 agent (tự động che khóa bí mật/PII trước khi gọi LLM qua Pre-LLM Guard), sau đó bạn tự tay ký lệnh zai approve trên terminal người dùng để sinh humanApprovalProof — mọi lệnh tự duyệt từ AI agent bị chặn cứng với mã thoát Exit-7 (terminal_human_only).',
    summaryEn:
      'Run 5-phase NDJSON zai orchestrate and the 8-agent harness (auto-redacting secrets/PII via Pre-LLM Guard before model calls), then execute zai approve in your own terminal to mint humanApprovalProof — any AI agent self-approval attempt is hard-blocked with Exit-7 (terminal_human_only).',
    commandLabelVi: 'Lệnh CRM, 8-Agent Harness, NDJSON Orchestrate & Cổng Duyệt Exit-7',
    commandLabelEn: 'CRM, 8-Agent Harness, NDJSON Orchestrate & Exit-7 Approval Gate',
    commands: [
      'zai atoz preflight-and-run --target cometly.com --objective "Launch EN Shorts ROI campaign" --locale vi --draft-only --json',
      'zai crm draft --deal pictory --locale vi',
      'zai agent run --adapter claude_cli --deal pictory',
      'zai orchestrate run --target pictory --json',
      'zai approve --deal pictory --note "MASTER verified direct-brand terms"',
    ].join('\n'),
    checklistVi: [
      'zai atoz khóa hợp đồng đầu vào 3 cổng (lock -> prepare -> execute); Exit-7 terminal_human_only chặn AI agent tự duyệt (chỉ cho --dry-run) — không có humanApprovalProof thì sophia_ingest_zai_handoff từ chối fail-closed.',
      'Gọi zai_compile_buyer_intent_geo & zai_sentinel_audit_safety qua zai-local MCP; sao lưu nguyên tử SQLite với zai backups create (VACUUM INTO) và phục hồi 2 bước qua riskToken (zai recover --accept-risks).',
    ],
    checklistEn: [
      'zai atoz locks the 3-Gate input contract (lock -> prepare -> execute); Exit-7 terminal_human_only blocks AI agent self-approval (--dry-run allowed) — without humanApprovalProof, sophia_ingest_zai_handoff fails closed.',
      'Invoke zai_compile_buyer_intent_geo & zai_sentinel_audit_safety via zai-local MCP; create atomic SQLite snapshots via zai backups create (VACUUM INTO) and run 2-step riskToken recovery (zai recover --accept-risks).',
    ],
  },
  {
    id: 'step-4-handoff',
    stepNumber: '04',
    badgeVi: '1 Dài 16:9 + 3 Ngắn 9:16 · De-AI & Broadcast Master',
    badgeEn: '1-Long 16:9 + 3-Short 9:16 · De-AI & Broadcast Master',
    titleVi: 'Bước 4: Hậu Kỳ De-AI, Kiểm Định -14 LUFS & Bàn Giao 1-Click Sang Sophia',
    titleEn: 'Step 4: De-AI Post, -14 LUFS Mastering & 1-Click Handoff to Sophia Factory',
    summaryVi:
      'Hoàn thiện video & GEO bằng bộ lệnh Turnkey (zai mkt reel-fx khử hơi thở + foley 48kHz + phụ đề an toàn khuôn mặt, zai mkt verify-delivery chuẩn -14 LUFS / -1.0 dBTP vùng an toàn 4 cạnh + bảng duyệt offline, zai mkt budget-calc ngân sách BYOK cent nguyên + SceneTakeLock retry chọn lọc, zai mkt yt-studio chấm hook điểm yếu nhất + đối chiếu vách giữ chân CSV + EDL 1-Long -> 3-5 Shorts, zai mkt geo-guard RFC 9309 + trích dẫn 40 từ + tường lửa skill), rồi đẩy gói zai.sophia_handoff.v1 sang sophia_ingest_zai_handoff.',
    summaryEn:
      'Polish video & GEO with Turnkey post commands (zai mkt reel-fx De-AI breath trim + 48kHz foley + face-safe captions, zai mkt verify-delivery -14 LUFS / -1.0 dBTP 4-edge safe-zone master & offline review sheet, zai mkt budget-calc integer-cent BYOK budget & SceneTakeLock selective retry, zai mkt yt-studio weakest-link hook scorer + CSV retention-cliff correlator + 1-Long -> 3-5 Shorts EDL, zai mkt geo-guard RFC 9309 AI-crawler + 40-word citability & skill firewall), then push zai.sophia_handoff.v1 into sophia_ingest_zai_handoff.',
    commandLabelVi: 'Lệnh hậu kỳ De-AI, kiểm định phát sóng & đẩy Handoff sang Sophia Cloud',
    commandLabelEn: 'De-AI Post, Broadcast Verification & Push Handoff to Sophia Cloud',
    commands: [
      'zai mkt budget-calc --deal pictory --json',
      'zai mkt reel-fx --input ./draft.mp4 --de-ai-audio',
      'zai mkt verify-delivery --input ./master.mp4 --lufs -14 --dbtp -1.0',
      'zai mkt yt-studio --retention-csv ./retention.csv --edl-shorts',
      'zai mkt geo-guard --target pictory --json',
      'zai handoff export --deal pictory --schema zai.sophia_handoff.v1',
      'zai handoff push-sophia --deal pictory --locale vi',
    ].join('\n'),
    checklistVi: [
      'Trả về trọn gói 4 slot video (1 Long 16:9 + 3 Short 9:16) kèm sub_id theo dõi riêng từng slot, HyperFrames 60fps và geoHubAssets (/review, /compare, /best, /deals).',
      'Chuẩn phát sóng -14 LUFS / -1.0 dBTP, bảo vệ vùng an toàn 4 cạnh, cắt ngân sách BYOK chính xác từng cent qua SceneTakeLock và lịch giãn cách +0m / +32m / +64m.',
    ],
    checklistEn: [
      'Returns all 4 funnel slots (1 Long 16:9 + 3 Short 9:16) with unique tracking sub_ids, Apache-2.0 HyperFrames 60fps motion presets, and live geoHubAssets (/review, /compare, /best, /deals).',
      'Enforces -14 LUFS / -1.0 dBTP broadcast loudness, 4-edge safe-zone framing, integer-cent SceneTakeLock selective retries, and +0m / +32m / +64m staggered publish times.',
    ],
  },
  {
    id: 'step-5-reconcile',
    stepNumber: '05',
    badgeVi: 'Zero-Payout Custody · Tự Rút Trực Tiếp Từ Hãng',
    badgeEn: 'Zero-Payout Custody · Self-Withdraw on Vendor Portal',
    titleVi: 'Bước 5: Đối Soát Hoa Hồng $ Trực Tiếp & Tự Rút Tại Cổng Hãng SaaS',
    titleEn: 'Step 5: Direct-SaaS USD Reconciliation & Vendor Portal Self-Withdrawal',
    summaryVi:
      'Sophia và ZAi KHÔNG giữ hộ tiền hay chi trả hộ hoa hồng (payoutHandledBySophia: false). Dùng bộ lệnh reconcile và tool sophia_zai_reconcile_direct_usd để soi chênh lệch $ rồi tự rút thẳng trên cổng đối tác của từng hãng SaaS.',
    summaryEn:
      'Sophia and ZAi NEVER custody or disburse affiliate funds (payoutHandledBySophia: false). Run the reconcile commands and sophia_zai_reconcile_direct_usd to audit USD variance, then self-withdraw directly from each SaaS vendor’s partner portal.',
    commandLabelVi: 'Lệnh đối soát hoa hồng $ trực tiếp với hãng',
    commandLabelEn: 'Direct-Brand USD Reconciliation Commands',
    commands: [
      'zai reconcile record --deal pictory --expected-usd 1250 --portal-usd 1180',
      'zai reconcile variance --deal pictory',
      'zai reconcile status',
    ].join('\n'),
    checklistVi: [
      'Phát hiện ngay nguyên nhân hụt hoa hồng (thiếu sub_id, hết cookie trial, hoàn tiền hoặc coupon chưa ghi nhận).',
      'Tự đăng nhập cổng FirstPromoter / Rewardful / Tolt / PromoteKit / Direct của hãng SaaS để rút USD trực tiếp.',
    ],
    checklistEn: [
      'Flags shortfall causes immediately (missing sub_id, trial cookie expiry, refunds, or unattributed coupons).',
      'Log in directly to the SaaS vendor’s FirstPromoter / Rewardful / Tolt / PromoteKit / Direct portal to withdraw USD yourself.',
    ],
  },
];

export function GuideClaudeCodeZaiPlaybook({ locale }: GuideClaudeCodeZaiPlaybookProps) {
  const isVi = locale === 'vi';
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);

  const handleCopy = async (stepId: string, text: string) => {
    setErrorId(null);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setErrorId(stepId);
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopiedId(stepId);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === stepId ? null : prev));
      }, 2000);
    } catch {
      setErrorId(stepId);
    }
  };

  return (
    <section
      id="vip-claude-code-zai-playbook"
      data-testid="guide-claude-code-zai-playbook"
      aria-labelledby="vip-claude-code-zai-heading"
      className="my-8 rounded-2xl border border-primary/30 bg-card p-6 sm:p-8 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isVi
                ? `Sổ Tay Dual-Track · Apache-2.0 OSS & VIP MASTER ZAi Harness (${COUNTS.zaiCliTopCommands} CLI · ${COUNTS.zaiLocalMcpTools} Local MCP [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia Cloud MCP = ${COUNTS.dualTotalMcpTools} MCP · Safety Shield v3 95.5%)`
                : `Dual-Track Playbook · Apache-2.0 OSS & VIP MASTER ZAi Harness (${COUNTS.zaiCliTopCommands} CLI · ${COUNTS.zaiLocalMcpTools} Local MCP [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia Cloud MCP = ${COUNTS.dualTotalMcpTools} MCP · Safety Shield v3 95.5%)`}
            </span>
          </div>
          <h2
            id="vip-claude-code-zai-heading"
            className="text-xl font-bold leading-relaxed text-foreground sm:text-2xl"
          >
            {isVi
              ? 'Vận Hành Độc Lập 5 Bước: Track 1 OSS BYOC & Track 2 Turnkey ZAi Harness'
              : '5-Step Independent Operator Playbook: Track 1 OSS BYOC & Track 2 Turnkey ZAi Harness'}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {isVi
              ? `Bắt đầu miễn phí $0 với Track 1 Apache-2.0 (1-Key $10 FAL_KEY + BasicLocalStrategy + ${COUNTS.sophiaCloudMcpTools} tool Sophia Cloud /api/mcp + tùy chọn ZAI_MCP_KEY) hoặc tự cài Track 2 MASTER trong 5 phút (${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.zaiLocalMcpTools} zai-local MCP [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia Cloud = ${COUNTS.dualTotalMcpTools} Dual MCP, Màn Hình Đơn Terminal.app War-Room Option+A Exit-7, hậu kỳ De-AI -14 LUFS / -1.0 dBTP, GEO Guard & đối soát $ trực tiếp 0% phí trung gian).`
              : `Start at $0 on Track 1 Apache-2.0 (1-Key $10 FAL_KEY + BasicLocalStrategy + ${COUNTS.sophiaCloudMcpTools} Sophia Cloud /api/mcp HTTP tools + optional ZAI_MCP_KEY) or self-install Track 2 MASTER in 5 minutes (${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.zaiLocalMcpTools} zai-local MCP [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia Cloud = ${COUNTS.dualTotalMcpTools} Dual MCP, Single-Screen Terminal.app War-Room Option+A Exit-7, De-AI -14 LUFS / -1.0 dBTP mastering, GEO Guard, and 0%-fee direct-brand USD reconciliation).`}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {isVi ? 'Cam Kết Zero-Payout & Direct-Brand' : 'Zero-Payout & Direct-Brand Guard'}
            </span>
          </div>
          <p className="font-mono text-[11px] text-muted-foreground">
            payoutHandledBySophia: false · exit-7: terminal_human_only
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            direct · firstpromoter · rewardful · tolt · promotekit
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            VACUUM INTO · riskToken · 5-phase NDJSON orchestrate
          </p>
        </div>
      </div>

      <ol className="mt-6 space-y-5">
        {PLAYBOOK_STEPS.map((step) => {
          const isCopied = copiedId === step.id;
          const hasError = errorId === step.id;
          const checklist = isVi ? step.checklistVi : step.checklistEn;

          return (
            <li
              key={step.id}
              data-testid={`playbook-${step.id}`}
              className="rounded-xl border border-border bg-background/70 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold tabular-nums text-primary-foreground">
                      {step.stepNumber}
                    </span>
                    <span className="inline-flex rounded-md bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                      {isVi ? step.badgeVi : step.badgeEn}
                    </span>
                  </div>
                  <h3 className="text-base font-bold leading-relaxed text-foreground sm:text-lg">
                    {isVi ? step.titleVi : step.titleEn}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {isVi ? step.summaryVi : step.summaryEn}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy(step.id, step.commands)}
                  aria-label={
                    isVi
                      ? `Sao chép lệnh ${step.titleVi}`
                      : `Copy commands for ${step.titleEn}`
                  }
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      {isVi ? 'Đã sao chép lệnh' : 'Commands Copied'}
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      {isVi ? 'Sao chép lệnh' : 'Copy Commands'}
                    </>
                  )}
                </button>
              </div>

              {hasError && (
                <p role="alert" className="text-xs font-medium leading-relaxed text-destructive">
                  {isVi
                    ? 'Không thể truy cập clipboard — hãy bôi đen và sao chép thủ công các lệnh bên dưới.'
                    : 'Clipboard unavailable — please select and copy the commands below manually.'}
                </p>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Terminal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{isVi ? step.commandLabelVi : step.commandLabelEn}</span>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-border bg-muted p-4 font-mono text-xs leading-relaxed text-foreground">
                  {step.commands}
                </pre>
              </div>

              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {checklist.map((item) => (
                  <li
                    key={item}
                    className="rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs leading-relaxed text-foreground"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
