'use client';

/**
 * VIP MASTER Bilingual Playbook: ZAi Marketing Kit Harness (Control Plane)
 * x Sophia AI Factory /api/mcp (18-Tool Execution Plane · 51 Dual MCP Total)
 *
 * Strictly obeys Zen Design OS V2.1.0 (DS-MKT-01):
 * - Zero raw hex/rgb/hsl colors (semantic design tokens only)
 * - Google Sans Flex for UI/headings/body/KPIs (Vietnamese leading-relaxed)
 * - JetBrains Mono strictly for CLI commands, JSON schemas, SHA-256 hashes, and MCP tool names
 * - WCAG 2.2 AA >= 44px touch targets with inline role="alert" clipboard confirmation/fallback
 *
 * @module app/[locale]/guide/guide-zai-marketing-kit-playbook
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Layers,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

export interface GuideZaiMarketingKitPlaybookProps {
  readonly locale: 'vi' | 'en';
}

interface MarketingOutcomeStep {
  readonly id: string;
  readonly stepNumber: string;
  readonly shortTabVi: string;
  readonly shortTabEn: string;
  readonly badgeVi: string;
  readonly badgeEn: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly summaryVi: string;
  readonly summaryEn: string;
  readonly localMcpTools: readonly string[];
  readonly sophiaMcpTools: readonly string[];
  readonly commandLabelVi: string;
  readonly commandLabelEn: string;
  readonly commands: string;
  readonly checklistVi: readonly string[];
  readonly checklistEn: readonly string[];
}

const ARCHITECTURE_PILLS: readonly { readonly id: string; readonly vi: string; readonly en: string }[] = [
  {
    id: 'split-plane',
    vi: `ZAi Marketing Kit Control Plane (${COUNTS.zaiCliTopCommands} CLI · ${COUNTS.zaiLocalMcpTools} Local MCP [${COUNTS.zaiCoreProfileMcpTools}-Core]) ↔ Sophia /api/mcp ${COUNTS.sophiaCloudMcpTools}-Tool Execution Engine (${COUNTS.dualTotalMcpTools} Dual MCP)`,
    en: `ZAi Marketing Kit Control Plane (${COUNTS.zaiCliTopCommands} CLI · ${COUNTS.zaiLocalMcpTools} Local MCP [${COUNTS.zaiCoreProfileMcpTools}-Core]) ↔ Sophia /api/mcp ${COUNTS.sophiaCloudMcpTools}-Tool Execution Engine (${COUNTS.dualTotalMcpTools} Dual MCP)`,
  },
  {
    id: 'geo-dual-read',
    vi: 'Zero-Shopify Dual-Read GEO + GEO Guard',
    en: 'Zero-Shopify Dual-Read GEO + GEO Guard',
  },
  {
    id: 'sha256-gate',
    vi: 'SHA-256 Claim Gate · -14 LUFS / -1.0 dBTP',
    en: 'SHA-256 Claim Gate · -14 LUFS / -1.0 dBTP',
  },
  {
    id: 'exit-7-approval',
    vi: 'Exit-7 Human Approval · zai atoz 3-Gate',
    en: 'Exit-7 Human Approval · zai atoz 3-Gate',
  },
];

const MARKETING_OUTCOMES: readonly MarketingOutcomeStep[] = [
  {
    id: 'outcome-1-research',
    stepNumber: '01',
    shortTabVi: '1. Nghiên cứu & Đối đầu',
    shortTabEn: '1. Research & Battlecard',
    badgeVi: 'SQLite SHA-256 · Tách Bạch Bằng Chứng',
    badgeEn: 'SQLite SHA-256 · Evidence Separation',
    titleVi: 'Nghiên cứu & Thẻ Đối Đầu (zai mkt research + competitor)',
    titleEn: 'Research & Competitor Battlecards (zai mkt research + competitor)',
    summaryVi:
      'Tách bạch hoàn toàn bằng chứng SQLite có mã băm content_sha256 khỏi suy diễn chiến lược. Mọi con số giá gói, ngày dùng thử và hoa hồng Direct-Brand đều gắn evidence_id trước khi lập thẻ đối đầu đối thủ.',
    summaryEn:
      'Strictly separate SQLite evidence stamped with content_sha256 from strategic inference. Every pricing tier, trial window, and Direct-Brand commission rate binds to an evidence_id before compiling competitor battlecards.',
    localMcpTools: ['zai_mkt_brand_battlecard'],
    sophiaMcpTools: [],
    commandLabelVi: 'Lệnh nghiên cứu bằng chứng & xuất thẻ đối đầu đối thủ',
    commandLabelEn: 'Evidence-Backed Research & Competitor Battlecard Commands',
    commands: [
      'zai mkt research --target pictory --json',
      'zai mkt competitor --target pictory --vs invideo --json',
      'zai mkt budget-calc --target pictory --json',
    ].join('\n'),
    checklistVi: [
      'Chỉ chấp nhận 5 hạ tầng đối tác trực tiếp: direct, firstpromoter, rewardful, tolt, promotekit (chặn mọi sàn trung gian).',
      'Mỗi luận điểm giá/hoa hồng đều trỏ tới evidence_id (content_sha256) trong SQLite cục bộ.',
    ],
    checklistEn: [
      'Accepts only 5 direct-brand infrastructures: direct, firstpromoter, rewardful, tolt, promotekit (hard-rejects intermediary networks).',
      'Every price or commission claim references a local SQLite evidence_id (content_sha256).',
    ],
  },
  {
    id: 'outcome-2-copy',
    stepNumber: '02',
    shortTabVi: '2. Brand & Copy 25-CRO',
    shortTabEn: '2. Brand & 25-Pt CRO',
    badgeVi: '25 Điểm CRO · Chặn Khan Hiếm Giả',
    badgeEn: '25-Point CRO · Zero Unverified Claims',
    titleVi: 'Định vị, Tâm lý học & Copy 25 Điểm CRO (zai mkt brand + copy)',
    titleEn: 'Positioning, Psychology & 25-Point CRO Copy (zai mkt brand + copy)',
    summaryVi:
      'Xây dựng góc định vị thương hiệu và chấm điểm copy theo khung 25 tiêu chí CRO. Chặn cứng câu chữ phóng đại, khan hiếm giả (fake scarcity) và mọi số liệu chưa có chứng cứ SHA-256.',
    summaryEn:
      'Define brand positioning angles and score conversion copy against the 25-point CRO rubric. Hard-blocks hyperbole, fake scarcity, and any unverified number lacking a SHA-256 evidence_id.',
    localMcpTools: ['zai_mkt_brand_battlecard', 'zai_mkt_copy_cro'],
    sophiaMcpTools: [],
    commandLabelVi: 'Lệnh định vị thương hiệu & kiểm định Copy 25 điểm CRO',
    commandLabelEn: 'Brand Positioning & 25-Point CRO Copy Audit Commands',
    commands: [
      'zai mkt brand --target pictory --locale vi',
      'zai mkt copy --target pictory --audit-25pt --json',
    ].join('\n'),
    checklistVi: [
      'Bộ lọc Zero-Unverified-Claim tự động từ chối copy chứa cam kết thu nhập ảo hoặc đồng hồ đếm ngược giả.',
      'Xuất bản thảo song ngữ Việt-Anh sẵn sàng cho kịch bản video và trang đích GEO.',
    ],
    checklistEn: [
      'Zero-Unverified-Claim gate automatically rejects hype income promises or fabricated countdown timers.',
      'Outputs bilingual VI+EN copy blocks ready for video scripts and GEO landing pages.',
    ],
  },
  {
    id: 'outcome-3-seo',
    stepNumber: '03',
    shortTabVi: '3. pSEO & Dual-Read GEO',
    shortTabEn: '3. pSEO & Dual-Read GEO',
    badgeVi: 'Zero-Shopify · JSON-LD + /md AI Citation',
    badgeEn: 'Zero-Shopify · JSON-LD + /md AI Citation',
    titleVi: 'Hàng đợi pSEO / Dual-Read GEO & JSON-LD (zai mkt seo → sophia_compile_geo_seo_pack)',
    titleEn: 'pSEO Queue / Dual-Read GEO & JSON-LD (zai mkt seo → sophia_compile_geo_seo_pack)',
    summaryVi:
      'Biên dịch cụm từ khóa ý định mua hàng và đẩy sang Sophia Cloud qua sophia_compile_geo_seo_pack để xuất trọn bộ trang /review, /compare, /best, /deals kèm bản /md tinh gọn cho AI trích dẫn mà không cần Shopify.',
    summaryEn:
      'Compile buyer-intent keyword clusters and call sophia_compile_geo_seo_pack on Sophia Cloud to publish /review, /compare, /best, /deals alongside clean /md mirrors for AI citation with zero Shopify.',
    localMcpTools: [],
    sophiaMcpTools: ['sophia_compile_geo_seo_pack'],
    commandLabelVi: 'Lệnh lập hàng đợi pSEO & biên dịch gói Dual-Read GEO',
    commandLabelEn: 'pSEO Queue & Dual-Read GEO Pack Compilation Command',
    commands: [
      'zai mkt seo --target pictory --geo-dual-read --json',
      'zai mkt geo-guard --target pictory --json',
    ].join('\n'),
    checklistVi: [
      'Tự động sinh cấu trúc JSON-LD và 4 tuyến Dual-Read GEO (/review, /compare, /best, /deals + /md).',
      'Không cần dựng cửa hàng Shopify hay cài plugin SEO nặng nề — triển khai trực tiếp trên aff.mekongmind.com.',
    ],
    checklistEn: [
      'Generates structured JSON-LD and all 4 Dual-Read GEO routes (/review, /compare, /best, /deals + /md).',
      'Zero Shopify storefront or heavy plugins required — deploys directly on aff.mekongmind.com.',
    ],
  },
  {
    id: 'outcome-4-abtest',
    stepNumber: '04',
    shortTabVi: '4. 3-Hook A/B UCB1',
    shortTabEn: '4. 3-Hook A/B UCB1',
    badgeVi: 'Z-Test · MDE & Chỉ Số EPC Mục Tiêu',
    badgeEn: 'Z-Test · MDE & Target EPC',
    titleVi: 'Thiết kế Thí nghiệm 3-Hook A/B UCB1 (zai mkt ab-test)',
    titleEn: '3-Hook A/B UCB1 Experiment Design (zai mkt ab-test)',
    summaryVi:
      'Tính trước cỡ mẫu z-test, ngưỡng khác biệt tối thiểu (MDE) và chỉ số EPC mục tiêu cho 3 biến thể mở đầu (3-Hook) chạy thuật toán phân bổ lưu lượng UCB1 Multi-Armed Bandit.',
    summaryEn:
      'Pre-calculate z-test sample size, Minimum Detectable Effect (MDE), and target EPC for 3 opening hooks powered by UCB1 Multi-Armed Bandit traffic allocation.',
    localMcpTools: ['zai_mkt_plan_campaign_ab'],
    sophiaMcpTools: [],
    commandLabelVi: 'Lệnh tính cỡ mẫu z-test & thiết kế ma trận 3-Hook UCB1',
    commandLabelEn: 'Z-Test Sample Size & 3-Hook UCB1 Matrix Command',
    commands: [
      'zai mkt ab-test --target pictory --hooks 3 --mde 0.15 --json',
      'zai mkt reel-fx --input ./draft.mp4 --de-ai-audio',
      'zai mkt verify-delivery --input ./master.mp4 --lufs -14 --dbtp -1.0',
    ].join('\n'),
    checklistVi: [
      'Chặn tình trạng dừng test sớm khi chưa đủ cỡ mẫu thống kê z-test.',
      'Khóa sẵn 3 biến thể hook có sub_id riêng để Sophia tự động dồn traffic về hook thắng cuộc.',
    ],
    checklistEn: [
      'Prevents premature test stops before reaching statistical z-test sample power.',
      'Locks 3 distinct hook variants with unique sub_ids so Sophia shifts traffic to the winning hook.',
    ],
  },
  {
    id: 'outcome-5-campaign',
    stepNumber: '05',
    shortTabVi: '5. Duyệt Exit-7 & Thực thi',
    shortTabEn: '5. Exit-7 & Execute',
    badgeVi: 'Vault Secret · 16:9 + 3×9:16 + 5-Gate',
    badgeEn: 'Vault Secret · 16:9 + 3×9:16 + 5-Gate',
    titleVi: 'Đóng gói Chiến dịch, Duyệt Exit-7 & Thực thi Sophia (campaign → approve → push-sophia)',
    titleEn: 'Campaign Packaging, Exit-7 Approval & Sophia Execution (campaign → approve → push-sophia)',
    summaryVi:
      'Lệnh campaign create dừng ở trạng thái ready_for_review. Operator <your_handle> tự chạy zai approve trên terminal người dùng (cổng Exit-7), sau đó truyền ${secret:SOPHIA_RAAS_API_KEY} an toàn trong bộ nhớ để gọi sophia_execute_marketing_campaign đúc 1 Video Dài 16:9 + 3 Ngắn 9:16 + HyperFrames 60fps + Lịch đăng 5-Gate.',
    summaryEn:
      'Campaign creation halts at ready_for_review. Operator <your_handle> runs zai approve in a human terminal (Exit-7 gate), then passes ${secret:SOPHIA_RAAS_API_KEY} strictly in memory to sophia_execute_marketing_campaign to render 1 Long 16:9 + 3 Short 9:16 + HyperFrames 60fps + 5-Gate Schedule.',
    localMcpTools: ['zai_mkt_plan_campaign_ab'],
    sophiaMcpTools: ['sophia_execute_marketing_campaign'],
    commandLabelVi: 'Chuỗi lệnh Đóng gói → Ký duyệt Exit-7 → Đẩy sang Sophia Cloud',
    commandLabelEn: 'Package → Exit-7 Human Approval → Push to Sophia Cloud',
    commands: [
      'zai atoz preflight-and-run --target cometly.com --objective "Launch EN Shorts ROI campaign" --locale vi --draft-only --json',
      'zai mkt campaign create --target pictory --locale vi',
      'zai approve --type campaign --id <campaign_id> --by <your_handle> --ref MKT-LAUNCH',
      "zai mkt push-sophia --campaign <campaign_id> --api-key '${secret:SOPHIA_RAAS_API_KEY}'",
    ].join('\n'),
    checklistVi: [
      'Không bao giờ dán API key thô vào prompt — context-firewall giải mã ${secret:SOPHIA_RAAS_API_KEY} chỉ trong bộ nhớ RAM cho aff.mekongmind.com.',
      'AI agent tự gọi approve sẽ bị chặn cứng với mã Exit-7 (terminal_human_only).',
    ],
    checklistEn: [
      'Never paste raw API keys in prompts — context-firewall resolves ${secret:SOPHIA_RAAS_API_KEY} strictly in memory for aff.mekongmind.com.',
      'Any AI agent attempting self-approval is hard-blocked with Exit-7 (terminal_human_only).',
    ],
  },
  {
    id: 'outcome-6-analytics',
    stepNumber: '06',
    shortTabVi: '6. Telemetry & Phễu 5 Tầng',
    shortTabEn: '6. Telemetry & 5-Layer Funnel',
    badgeVi: 'Gỡ Lỗi Phễu 5 Tầng · 0% Giữ Tiền Hộ',
    badgeEn: '5-Layer Funnel Debug · 0% Payout Custody',
    titleVi: 'Kéo Số liệu & Gỡ lỗi Phễu 5 Tầng (sophia_pull_marketing_telemetry → zai mkt analytics)',
    titleEn: 'Telemetry Pull & 5-Layer Funnel Debugger (sophia_pull_marketing_telemetry → zai mkt analytics)',
    summaryVi:
      'Kéo số liệu thực thi từ Sophia Cloud qua sophia_pull_marketing_telemetry rồi phân tích cục bộ bằng zai_mkt_analyze_telemetry để tìm chính xác điểm rơi chuyển đổi ở từng tầng phễu và đối soát $ hoa hồng trực tiếp (0% giữ tiền hộ, none_self_withdraw_on_saas).',
    summaryEn:
      'Pull execution metrics from Sophia Cloud via sophia_pull_marketing_telemetry and diagnose locally with zai_mkt_analyze_telemetry to pinpoint conversion drop-offs across all 5 funnel layers and reconcile direct-brand $ (0% custody, none_self_withdraw_on_saas).',
    localMcpTools: ['zai_mkt_analyze_telemetry'],
    sophiaMcpTools: ['sophia_pull_marketing_telemetry'],
    commandLabelVi: 'Lệnh kéo Telemetry từ Sophia & gỡ lỗi phễu 5 tầng',
    commandLabelEn: 'Pull Sophia Telemetry & 5-Layer Funnel Diagnostic Command',
    commands: [
      "zai mkt analytics --campaign <campaign_id> --pull-sophia --api-key '${secret:SOPHIA_RAAS_API_KEY}' --json",
      'zai mkt yt-studio --retention-csv ./retention.csv --edl-shorts',
    ].join('\n'),
    checklistVi: [
      'Tự động chỉ ra tầng rơi mạnh nhất (Hook CTR → Watch Time → GEO Click → Trial → Paid USD).',
      'Sophia giữ 0% phí nền tảng và KHÔNG giữ hộ hoa hồng (payoutHandledBySophia: false) — tự rút $ trực tiếp trên cổng hãng SaaS.',
    ],
    checklistEn: [
      'Pinpoints the steepest drop-off layer automatically (Hook CTR → Watch Time → GEO Click → Trial → Paid USD).',
      '0% platform fee and zero payout custody (payoutHandledBySophia: false) — self-withdraw USD directly on each SaaS vendor portal.',
    ],
  },
];

function PlaybookHeader({ isVi }: { readonly isVi: boolean }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
      <div className="space-y-3 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          {ARCHITECTURE_PILLS.map((pill) => (
            <span
              key={pill.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
            >
              <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isVi ? pill.vi : pill.en}</span>
            </span>
          ))}
        </div>
        <h2
          id="vip-zai-marketing-kit-heading"
          className="text-xl font-bold leading-relaxed text-foreground sm:text-2xl"
        >
          {isVi
            ? 'Vòng Khép Kín 6 Kết Quả: ZAi Marketing Kit Harness × Sophia Cloud /api/mcp'
            : '6-Outcome Closed Loop: ZAi Marketing Kit Harness × Sophia Cloud /api/mcp'}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {isVi
            ? `Sổ tay thực chiến dành cho VIP MASTER <your_handle>: dùng ZAi cục bộ (${COUNTS.zaiCliTopCommands} lệnh CLI gồm zai atoz & ${COUNTS.zaiMktSubcommands} lệnh zai mkt · ${COUNTS.zaiLocalMcpTools} tool zai-local MCP hỗ trợ ${COUNTS.zaiCoreProfileMcpTools}-Core Profile) làm Mặt phẳng Điều khiển (bằng chứng SHA-256, De-AI reel-fx, kiểm định phát sóng -14 LUFS / -1.0 dBTP, yt-studio retention EDL, geo-guard RFC 9309, chấm copy 25 điểm CRO, ký duyệt Exit-7) và Sophia /api/mcp (${COUNTS.sophiaCloudMcpTools} tool HTTP — tổng ${COUNTS.dualTotalMcpTools} Dual MCP Tools) làm Mặt phẳng Thực thi (16:9 + 3×9:16, HyperFrames 60fps, Dual-Read GEO không Shopify, đối soát $ trực tiếp 0% giữ tiền hộ).`
            : `End-to-end VIP MASTER operating playbook for <your_handle>: run local ZAi (${COUNTS.zaiCliTopCommands} CLI commands including zai atoz & ${COUNTS.zaiMktSubcommands} zai mkt subcommands · ${COUNTS.zaiLocalMcpTools} zai-local MCP tools with ${COUNTS.zaiCoreProfileMcpTools}-Core Profile) as the Control Plane (SHA-256 evidence, De-AI reel-fx, -14 LUFS / -1.0 dBTP broadcast verification, yt-studio retention EDL, RFC 9309 geo-guard, 25-point CRO copy, Exit-7 human approval) and Sophia /api/mcp (${COUNTS.sophiaCloudMcpTools} HTTP tools — ${COUNTS.dualTotalMcpTools} Dual MCP Tools total) as the Execution Plane (16:9 + 3×9:16, HyperFrames 60fps, Zero-Shopify Dual-Read GEO, direct $ reconciliation with 0% payout custody).`}
        </p>
      </div>

      <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>
            {isVi
              ? 'Hàng Rào Direct-Brand & Bảo Mật Vault'
              : 'Direct-Brand & Vault Security Guard'}
          </span>
        </div>
        <p className="font-mono text-[11px] text-muted-foreground">
          payoutHandledBySophia: false · 0% fee · none_self_withdraw_on_saas
        </p>
        <p className="font-mono text-[11px] text-muted-foreground">
          direct · firstpromoter · rewardful · tolt · promotekit
        </p>
        <p className="font-mono text-[11px] text-muted-foreground">
          {'${secret:SOPHIA_RAAS_API_KEY}'} · content_sha256 · exit-7
        </p>
      </div>
    </div>
  );
}

interface OutcomeDetailPanelProps {
  readonly outcome: MarketingOutcomeStep;
  readonly isVi: boolean;
  readonly isCopied: boolean;
  readonly hasError: boolean;
  readonly onCopy: (stepId: string, text: string) => void;
}

function OutcomeDetailPanel({
  outcome,
  isVi,
  isCopied,
  hasError,
  onCopy,
}: OutcomeDetailPanelProps) {
  const title = isVi ? outcome.titleVi : outcome.titleEn;
  const checklist = isVi ? outcome.checklistVi : outcome.checklistEn;
  const copyLabel = isCopied
    ? isVi
      ? 'Đã sao chép lệnh'
      : 'Commands Copied'
    : isVi
      ? 'Sao chép lệnh'
      : 'Copy Commands';

  return (
    <div
      id={`panel-${outcome.id}`}
      role="tabpanel"
      aria-labelledby={`tab-${outcome.id}`}
      data-testid={`outcome-panel-${outcome.id}`}
      className="mt-5 rounded-xl border border-border bg-background/70 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold tabular-nums text-primary-foreground">
              {outcome.stepNumber}
            </span>
            <span className="inline-flex rounded-md bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {isVi ? outcome.badgeVi : outcome.badgeEn}
            </span>
          </div>
          <h3 className="text-base font-bold leading-relaxed text-foreground sm:text-lg">
            {title}
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {isVi ? outcome.summaryVi : outcome.summaryEn}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onCopy(outcome.id, outcome.commands)}
          aria-label={isVi ? `Sao chép lệnh ${title}` : `Copy commands for ${title}`}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
        >
          {isCopied ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4" aria-hidden="true" />
          )}
          {copyLabel}
        </button>
      </div>

      {isCopied && (
        <p role="alert" className="text-xs font-medium leading-relaxed text-primary">
          {isVi
            ? 'Đã sao chép lệnh vào clipboard — dán vào terminal hoặc Claude Code để chạy ngay.'
            : 'Commands copied to clipboard — paste into your terminal or Claude Code to execute.'}
        </p>
      )}

      {hasError && (
        <p role="alert" className="text-xs font-medium leading-relaxed text-destructive">
          {isVi
            ? 'Không thể truy cập clipboard — hãy bôi đen và sao chép thủ công các lệnh bên dưới.'
            : 'Clipboard unavailable — please select and copy the commands below manually.'}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {outcome.localMcpTools.map((toolName) => (
          <span
            key={toolName}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 py-1 font-mono text-[11px] text-foreground"
          >
            <span className="font-sans font-semibold text-muted-foreground">zai-local:</span>
            <span>{toolName}</span>
          </span>
        ))}
        {outcome.sophiaMcpTools.map((toolName) => (
          <span
            key={toolName}
            className="inline-flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 font-mono text-[11px] text-primary"
          >
            <span className="font-sans font-semibold">sophia /api/mcp:</span>
            <span>{toolName}</span>
          </span>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Terminal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>{isVi ? outcome.commandLabelVi : outcome.commandLabelEn}</span>
        </div>
        <pre className="overflow-x-auto rounded-xl border border-border bg-muted p-4 font-mono text-xs leading-relaxed text-foreground">
          {outcome.commands}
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
    </div>
  );
}

export function GuideZaiMarketingKitPlaybook({ locale }: GuideZaiMarketingKitPlaybookProps) {
  const isVi = locale === 'vi';
  const [activeOutcomeId, setActiveOutcomeId] = useState<string>(MARKETING_OUTCOMES[0]!.id);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const activeOutcome =
    MARKETING_OUTCOMES.find((step) => step.id === activeOutcomeId) ?? MARKETING_OUTCOMES[0]!;

  const handleSelectOutcome = (outcomeId: string) => {
    setActiveOutcomeId(outcomeId);
    setErrorId(null);
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const total = MARKETING_OUTCOMES.length;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % total;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + total) % total;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = total - 1;
    }
    if (nextIndex === null) {
      return;
    }
    event.preventDefault();
    const nextOutcome = MARKETING_OUTCOMES[nextIndex]!;
    handleSelectOutcome(nextOutcome.id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleCopy = async (stepId: string, text: string) => {
    setErrorId(null);
    setCopiedId(null);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setErrorId(stepId);
        return;
      }
      await navigator.clipboard.writeText(text);
      if (!isMountedRef.current) {
        return;
      }
      setCopiedId(stepId);
      resetTimerRef.current = window.setTimeout(() => {
        setCopiedId((prev) => (prev === stepId ? null : prev));
        resetTimerRef.current = null;
      }, 2000);
    } catch {
      if (!isMountedRef.current) {
        return;
      }
      setCopiedId(null);
      setErrorId(stepId);
    }
  };

  return (
    <section
      id="vip-zai-marketing-kit-playbook"
      data-testid="guide-zai-marketing-kit-playbook"
      aria-labelledby="vip-zai-marketing-kit-heading"
      className="my-8 rounded-2xl border border-primary/30 bg-card p-6 sm:p-8 shadow-sm"
    >
      <PlaybookHeader isVi={isVi} />

      <div
        role="tablist"
        aria-label={
          isVi
            ? 'Chọn 1 trong 6 kết quả của vòng khép kín ZAi Marketing Kit'
            : 'Select one of the 6 ZAi Marketing Kit closed-loop outcomes'
        }
        className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
      >
        {MARKETING_OUTCOMES.map((step, index) => {
          const isSelected = step.id === activeOutcome.id;
          return (
            <button
              key={step.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`tab-${step.id}`}
              type="button"
              role="tab"
              tabIndex={isSelected ? 0 : -1}
              aria-selected={isSelected}
              aria-controls={`panel-${step.id}`}
              data-testid={`outcome-tab-${step.id}`}
              onClick={() => handleSelectOutcome(step.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={
                isSelected
                  ? 'inline-flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-primary bg-primary/10 px-4 py-2.5 text-left text-xs font-bold leading-relaxed text-primary transition-colors'
                  : 'inline-flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-border bg-background/70 px-4 py-2.5 text-left text-xs font-semibold leading-relaxed text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors'
              }
            >
              <span
                className={
                  isSelected
                    ? 'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-[11px] font-bold tabular-nums text-primary-foreground'
                    : 'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-[11px] font-bold tabular-nums text-muted-foreground'
                }
              >
                {step.stepNumber}
              </span>
              <span className="truncate">{isVi ? step.shortTabVi : step.shortTabEn}</span>
            </button>
          );
        })}
      </div>

      <OutcomeDetailPanel
        outcome={activeOutcome}
        isVi={isVi}
        isCopied={copiedId === activeOutcome.id}
        hasError={errorId === activeOutcome.id}
        onCopy={(stepId, text) => void handleCopy(stepId, text)}
      />
    </section>
  );
}
