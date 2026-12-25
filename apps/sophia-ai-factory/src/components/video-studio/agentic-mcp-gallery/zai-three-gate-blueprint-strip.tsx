/**
 * Zone 3: Interactive 3-Gate + Exit-7 Blueprint Strip
 *
 * Horizontal 3-gate tactical progression strip:
 * - Gate 1: LOCK — 347-Deal Intel & 6R Veto
 * - Gate 2: PREPARE — 8 Zero-Risk Preflight Checks
 * - Gate 3: EXECUTE → EXIT-7 HUMAN LOCK → PUBLISH & $ RECONCILE
 *
 * Clicking any gate reveals its money-protection invariants and linked
 * `font-mono` Sophia MCP tool IDs.
 *
 * @module components/video-studio/agentic-mcp-gallery/zai-three-gate-blueprint-strip
 */

'use client';

import React, { useState } from 'react';
import { CheckCircle2, Lock, ShieldCheck, Zap } from 'lucide-react';
import type { SophiaMcpToolName } from '@/tree/mcp-video-agent';

export interface ZaiThreeGateBlueprintStripProps {
  readonly locale: 'vi' | 'en';
}

type GateId = 'gate_1' | 'gate_2' | 'gate_3';

interface GateBlueprintSpec {
  readonly id: GateId;
  readonly stepLabel: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly summaryVi: string;
  readonly summaryEn: string;
  readonly invariantsVi: readonly string[];
  readonly invariantsEn: readonly string[];
  readonly tools: readonly SophiaMcpToolName[];
}

const GATE_BLUEPRINTS: readonly GateBlueprintSpec[] = [
  {
    id: 'gate_1',
    stepLabel: '01',
    titleVi: 'CỔNG 1: LOCK — Tình Báo 347 Kèo & 6R Veto',
    titleEn: 'GATE 1: LOCK — 347-Deal Intel & 6R Veto',
    summaryVi:
      'Khóa chặt tiêu chuẩn 100% Direct-Brand SaaS, loại bỏ hoàn toàn mạng trung gian và xác minh Policy Drift trước khi chi 1 xu BYOK.',
    summaryEn:
      'Lock 100% Direct-Brand SaaS settlement, veto commission-shaving intermediaries, and audit Policy Drifts before spending $0.01 of BYOK credit.',
    invariantsVi: [
      'Cấm tuyệt đối PartnerStack, Impact, CJ, ShareASale, ClickBank, Awin, Rakuten.',
      'So sánh Cookie vs Free-Trial — tự động gắn cờ COUPON_LOCK_REQUIRED khi cookie ngắn.',
      'Chốt Bear/Base/Bull EV và 6R Outlier Hook Angle trước khi sinh kịch bản.',
    ],
    invariantsEn: [
      'Hard-block PartnerStack, Impact, CJ, ShareASale, ClickBank, Awin, Rakuten intermediaries.',
      'Verify Cookie vs Free-Trial window — auto-flag COUPON_LOCK_REQUIRED on short cookies.',
      'Lock Bear/Base/Bull EV and 6R Outlier Hook Angles prior to script generation.',
    ],
    tools: [
      'sophia_zai_hunt_deals',
      'sophia_sync_master_347_policy_ledger',
      'sophia_sync_zai_sovereign_oracle',
    ],
  },
  {
    id: 'gate_2',
    stepLabel: '02',
    titleVi: 'CỔNG 2: PREPARE — 8 Phép Thử Tiền Trạm 0 Rủi Ro',
    titleEn: 'GATE 2: PREPARE — 8 Zero-Risk Preflight Checks',
    summaryVi:
      'Kiểm tra số dư ví BYOK, kênh mạng xã hội, nhịp chống khóa 6/4/4 và chứng thực Sovereign Lease trước khi kích hoạt render hàng loạt.',
    summaryEn:
      'Verify BYOK wallet balances, social channel health, 6/4/4 anti-ban pacing, and Sovereign Lease entitlement prior to batch rendering.',
    invariantsVi: [
      'Giữ sẵn 10% Holdback Reserve trong dự toán BYOK để không bao giờ đứt mạch render.',
      'Ưu tiên 65% Real-UI 60fps ($0 M1 Max) kết hợp De-AI Hybrid để tối ưu chi phí thực tế.',
      'Kiểm tra OAuth & token kênh YouTube Shorts / TikTok / Reels trước khi lên lịch.',
    ],
    invariantsEn: [
      'Reserve a 10% BYOK Holdback Buffer so multi-hook render batches never stall mid-run.',
      'Prioritize 65% Real-UI 60fps ($0 M1 Max) blended with De-AI Hybrid to cut unit cost.',
      'Verify YouTube Shorts / TikTok / Reels OAuth channel readiness before scheduling.',
    ],
    tools: [
      'sophia_check_byok_balance',
      'sophia_check_social_channel_readiness',
      'sophia_issue_zai_sovereign_lease',
      'sophia_compute_prime_schedule',
    ],
  },
  {
    id: 'gate_3',
    stepLabel: '03',
    titleVi: 'CỔNG 3: EXECUTE → EXIT-7 NGƯỜI THẬT → XUẤT BẢN & ĐỐI SOÁT $',
    titleEn: 'GATE 3: EXECUTE → EXIT-7 HUMAN LOCK → PUBLISH & $ RECONCILE',
    summaryVi:
      'Sản xuất 1 Long + 3-7 Short, chấm VLM 5-Pass >= 90, ký C2PA, dừng tại Khóa Exit-7 chờ người thật duyệt rồi xuất bản & đối soát USD trực tiếp.',
    summaryEn:
      'Produce 1 Long + 3-7 Shorts, pass VLM 5-Pass >= 90, sign C2PA credentials, pause at Exit-7 Human Lock, then publish & reconcile direct USD.',
    invariantsVi: [
      'Khóa Exit-7 bắt buộc bằng chứng duyệt của người thật (humanApprovalProof) — không tự bắn mù.',
      'Ký siêu dữ liệu C2PA MP4 & xuất FCPXML 1.10 cho bàn dựng 60fps hoặc DaVinci Resolve.',
      'Đối soát trực tiếp doanh thu trên cổng hãng SaaS (payoutHandledBySophia=false, 0% giữ hộ).',
    ],
    invariantsEn: [
      'Exit-7 Lock requires explicit humanApprovalProof — zero blind unapproved publishing.',
      'Sign C2PA MP4 provenance and export DTD-valid FCPXML 1.10 for 60fps Flow NLE / Resolve.',
      'Reconcile USD variance directly against SaaS vendor portals (0% Sophia payout custody).',
    ],
    tools: [
      'sophia_ingest_zai_handoff',
      'sophia_plan_1long_3short_funnel',
      'sophia_score_video_conversion',
      'sophia_run_vlm_5pass_qa_critic',
      'sophia_sign_c2pa_mp4_credentials',
      'sophia_execute_marketing_campaign',
      'sophia_zai_reconcile_direct_usd',
    ],
  },
];

export function ZaiThreeGateBlueprintStrip({ locale }: ZaiThreeGateBlueprintStripProps) {
  const isVi = locale === 'vi';
  const [activeGateId, setActiveGateId] = useState<GateId>('gate_1');
  const activeGate = GATE_BLUEPRINTS.find((g) => g.id === activeGateId) ?? GATE_BLUEPRINTS[0]!;

  return (
    <section
      data-testid="zai-three-gate-blueprint-strip"
      aria-labelledby="zai-three-gate-heading"
      className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 id="zai-three-gate-heading" className="text-base font-bold text-foreground">
            {isVi
              ? 'Vùng 3 · Kiến Trúc Bảo Vệ Dòng Tiền 3 Cổng + Khóa Exit-7'
              : 'Zone 3 · 3-Gate + Exit-7 Money-Protection Blueprint'}
          </h3>
          <p className="text-xs text-muted-foreground">
            {isVi
              ? 'Nhấn từng cổng để xem quy tắc bất biến bảo vệ vốn BYOK và các công cụ MCP liên kết.'
              : 'Select any gate to inspect its capital-protection invariants and bound MCP tools.'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-semibold text-foreground">
          <Lock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Exit-7 Human Approval Lock
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {GATE_BLUEPRINTS.map((gate) => {
          const active = gate.id === activeGateId;
          return (
            <button
              key={gate.id}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveGateId(gate.id)}
              className={`flex min-h-[44px] flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors ${
                active
                  ? 'border-primary/40 bg-primary/10 text-foreground shadow-sm'
                  : 'border-border bg-muted/50 text-muted-foreground hover:border-primary/30 hover:text-foreground'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary tabular-nums">
                {gate.id === 'gate_1' && <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                {gate.id === 'gate_2' && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                {gate.id === 'gate_3' && <Zap className="h-3.5 w-3.5" aria-hidden="true" />}
                STEP {gate.stepLabel}
              </span>
              <span className="text-xs font-bold leading-snug text-foreground">
                {isVi ? gate.titleVi : gate.titleEn}
              </span>
            </button>
          );
        })}
      </div>

      <div
        data-testid="zai-three-gate-detail"
        className="rounded-xl border border-border bg-muted/50 p-4 space-y-3"
      >
        <p className="text-sm font-medium text-foreground">
          {isVi ? activeGate.summaryVi : activeGate.summaryEn}
        </p>
        <ul className="space-y-1.5 text-xs text-muted-foreground">
          {(isVi ? activeGate.invariantsVi : activeGate.invariantsEn).map((item) => (
            <li key={item} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {activeGate.tools.map((toolName) => (
            <code
              key={toolName}
              className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] text-foreground"
            >
              {toolName}
            </code>
          ))}
        </div>
      </div>
    </section>
  );
}
