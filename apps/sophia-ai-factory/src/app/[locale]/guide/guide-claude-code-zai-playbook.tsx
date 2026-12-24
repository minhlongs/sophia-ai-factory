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
import { MCP_ENDPOINT_URL } from '@/tree/mcp-video-agent';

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
    badgeVi: 'Cài Đặt 1 Phút · Local + Cloud MCP',
    badgeEn: '1-Minute Setup · Dual Local + Cloud MCP',
    titleVi: 'Bước 1: Cài ZAi CLI, Gắn Cầu Nối MCP Kép & Khóa Quyền ~/.zai/.env',
    titleEn: 'Step 1: Link ZAi CLI, Attach Dual MCP Servers & Lock ~/.zai/.env',
    summaryVi:
      'Gắn đồng thời ZAi CLI cục bộ (stdio) và Sophia Cloud (/api/mcp HTTP) vào Claude Code để agent vừa quét deal trực tiếp trên máy bạn vừa đẩy lệnh vào Xưởng Video Flagship 2026.',
    summaryEn:
      'Attach both local ZAi CLI (stdio) and Sophia Cloud (/api/mcp HTTP) to Claude Code so your agent scans direct-brand deals locally and dispatches directly into the Flagship 2026 Video Factory.',
    commandLabelVi: 'Lệnh cài đặt 1 lần trên Terminal',
    commandLabelEn: 'One-Time Terminal Setup Commands',
    commands: [
      'cd apps/zen-affiliate-intelligence && npm link',
      'mkdir -p ~/.zai && touch ~/.zai/.env && chmod 600 ~/.zai/.env',
      `claude mcp add --transport http sophia-video-affiliate ${MCP_ENDPOINT_URL} --header "Authorization: Bearer YOUR_SOPHIA_API_KEY"`,
      'claude mcp add --transport stdio zai-local -- node apps/zen-affiliate-intelligence/bin/zai.mjs mcp',
    ].join('\n'),
    checklistVi: [
      'Gắn trọn bộ 20 tool MCP cục bộ (zai-local stdio, gồm zai_sovereign_lease_status, zai_seal_merkle_provenance, zai_compile_buyer_intent_geo, zai_sentinel_audit_safety & 4 tool ZAi Marketing Kit) + 13 tool Sophia Cloud (/api/mcp HTTP với Ed25519 Sovereign Lease & Threat/EPC Oracle) — tổng 33 tool MCP & 28 lệnh ZAi CLI cho Claude Code.',
      'Chạy zai audit --json, zai guard doctor --json và zai sentinel sweep --json để kích hoạt ZAi Safety Shield v3 (trần bảo vệ 95.5%) và khóa quyền chmod 600 ~/.zai/.env.',
    ],
    checklistEn: [
      'Attaches all 20 local stdio MCP tools (zai-local, including zai_sovereign_lease_status, zai_seal_merkle_provenance, zai_compile_buyer_intent_geo, zai_sentinel_audit_safety & 4 ZAi Marketing Kit tools) + 13 Sophia Cloud /api/mcp HTTP tools (with Ed25519 Sovereign Lease & Threat/EPC Oracle) — 33 MCP tools & 28 ZAi CLI commands total in Claude Code.',
      'Run zai audit --json, zai guard doctor --json, and zai sentinel sweep --json to activate ZAi Safety Shield v3 (95.5% protection ceiling) and enforce chmod 600 ~/.zai/.env.',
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
      'zai crm draft --deal pictory --locale vi',
      'zai agent run --adapter claude_cli --deal pictory',
      'zai orchestrate run --target pictory --json',
      'zai approve --deal pictory --note "MASTER verified direct-brand terms"',
    ].join('\n'),
    checklistVi: [
      'Exit-7 terminal_human_only chặn AI agent tự duyệt (chỉ cho --dry-run); không có humanApprovalProof thì sophia_ingest_zai_handoff từ chối fail-closed.',
      'Sao lưu nguyên tử SQLite với zai backups create (VACUUM INTO) và phục hồi 2 bước qua riskToken (zai recover --accept-risks).',
    ],
    checklistEn: [
      'Exit-7 terminal_human_only blocks AI agent self-approval (--dry-run allowed); without humanApprovalProof, sophia_ingest_zai_handoff fails closed.',
      'Create atomic SQLite snapshots via zai backups create (VACUUM INTO) and run 2-step riskToken recovery (zai recover --accept-risks).',
    ],
  },
  {
    id: 'step-4-handoff',
    stepNumber: '04',
    badgeVi: '1 Dài 16:9 + 3 Ngắn 9:16 · HyperFrames 60fps',
    badgeEn: '1-Long 16:9 + 3-Short 9:16 · HyperFrames 60fps',
    titleVi: 'Bước 4: Bàn Giao 1-Click Sang Xưởng Video Flagship 2026',
    titleEn: 'Step 4: 1-Click Handoff to Sophia Flagship 2026 Video Factory',
    summaryVi:
      'Đẩy gói zai.sophia_handoff.v1 từ ZAi CLI sang Sophia Cloud để gọi sophia_ingest_zai_handoff: tự động sinh phễu 1 Video Dài 16:9 (1920×1080) + 3 Video Ngắn 9:16 (1080×1920), khối B-Roll HyperFrames 60fps, lịch đăng giờ vàng 12 thị trường và trả về ngay bộ URL GEO Hub (/review, /compare, /best, /deals + /md) không cần Shopify.',
    summaryEn:
      'Push your zai.sophia_handoff.v1 bundle from ZAi CLI into Sophia Cloud via sophia_ingest_zai_handoff: atomically generates 1 Long 16:9 (1920×1080) + 3 Short 9:16 (1080×1920) funnel specs, HyperFrames 60fps B-Roll motion blocks, a 12-market Buyer Prime-Time Schedule, and live Zero-Shopify Dual-Read GEO Hub URLs (/review, /compare, /best, /deals + /md).',
    commandLabelVi: 'Lệnh đẩy gói Handoff sang Sophia Cloud',
    commandLabelEn: 'Push Handoff Bundle to Sophia Cloud',
    commands: [
      'zai handoff export --deal pictory --schema zai.sophia_handoff.v1',
      'zai handoff push-sophia --deal pictory --locale vi',
    ].join('\n'),
    checklistVi: [
      'Trả về trọn gói 4 slot video (1 Long 16:9 + 3 Short 9:16) kèm sub_id theo dõi riêng từng slot và geoHubAssets (/review, /compare, /best, /deals).',
      'Kèm khuyến nghị HyperFrames 60fps (Apache-2.0) và lịch giãn cách +0m / +32m / +64m.',
    ],
    checklistEn: [
      'Returns all 4 funnel slots (1 Long 16:9 + 3 Short 9:16) with unique tracking sub_ids plus live geoHubAssets (/review, /compare, /best, /deals).',
      'Includes Apache-2.0 HyperFrames 60fps motion presets and +0m / +32m / +64m staggered publish times.',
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
                ? 'Sổ Tay VIP MASTER · ZAi AgentKit Harness (28 CLI · 20 Local MCP + 13 Sophia Cloud MCP · Ed25519 Lease & Merkle Seal · Safety Shield v3 95.5%)'
                : 'VIP MASTER Playbook · ZAi AgentKit Harness (28 CLI · 20 Local MCP + 13 Sophia Cloud MCP · Ed25519 Lease & Merkle Seal · Safety Shield v3 95.5%)'}
            </span>
          </div>
          <h2
            id="vip-claude-code-zai-heading"
            className="text-xl font-bold leading-relaxed text-foreground sm:text-2xl"
          >
            {isVi
              ? 'Vận Hành Độc Lập 5 Bước: Từ ZAi CLI Cục Bộ Đến Xưởng Video Flagship 2026'
              : '5-Step Independent Operator Playbook: Local ZAi CLI to Flagship 2026 Video Factory'}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {isVi
              ? 'Quy trình tự chủ 100% dành cho gói MASTER: quét kèo SaaS Direct-Brand (0 sàn trung gian), ký duyệt thủ công, đẩy 1-click sang phễu 1 Dài 16:9 + 3 Ngắn 9:16 + HyperFrames 60fps và đối soát $ trực tiếp trên cổng hãng.'
              : '100% self-serve MASTER workflow: scan Direct-Brand SaaS programs (0 intermediary marketplaces), issue human approval, push 1-click into the 1-Long 16:9 + 3-Short 9:16 + HyperFrames 60fps factory, and reconcile direct-brand USD on each vendor portal.'}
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
