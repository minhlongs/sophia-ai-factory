/**
 * Zone 4: Sovereign 18-Tool MCP Tactical Matrix
 *
 * Dynamically renders ALL 18 tools from `MCP_TOOL_DESCRIPTORS`
 * (`@/tree/mcp-video-agent`) grouped into 5 filterable tactical category pills
 * (`All 18` + 5 pillars), showing required scope badges and 1-click prompt copy.
 *
 * Zen Design OS V2.1.0 (`DS-MKT-01`): semantic tokens only, `font-mono` for
 * `sophia_*` tool IDs, `tabular-nums` for counts, >= 44px touch targets.
 *
 * @module components/video-studio/agentic-mcp-gallery/zai-sovereign-18-tools-matrix
 */

'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, Wrench } from 'lucide-react';
import {
  MCP_TOOL_DESCRIPTORS,
  type McpToolDescriptor,
  type SophiaMcpToolName,
} from '@/tree/mcp-video-agent';

export interface ZaiSovereign18ToolsMatrixProps {
  readonly locale: 'vi' | 'en';
}

type TacticalPillarId =
  | 'all'
  | 'deal_intel'
  | 'video_funnel'
  | 'deai_qa'
  | 'distribution'
  | 'sovereign_ops';

const TOOL_PILLAR_MAP: Record<SophiaMcpToolName, Exclude<TacticalPillarId, 'all'>> = {
  sophia_zai_hunt_deals: 'deal_intel',
  sophia_sync_master_347_policy_ledger: 'deal_intel',
  sophia_zai_reconcile_direct_usd: 'deal_intel',
  sophia_ingest_zai_handoff: 'video_funnel',
  sophia_plan_1long_3short_funnel: 'video_funnel',
  sophia_score_video_conversion: 'video_funnel',
  sophia_export_fcpxml_110: 'video_funnel',
  sophia_list_inspiration_workflows: 'video_funnel',
  sophia_run_vlm_5pass_qa_critic: 'deai_qa',
  sophia_sign_c2pa_mp4_credentials: 'deai_qa',
  sophia_compute_prime_schedule: 'distribution',
  sophia_execute_marketing_campaign: 'distribution',
  sophia_compile_geo_seo_pack: 'distribution',
  sophia_pull_marketing_telemetry: 'distribution',
  sophia_check_byok_balance: 'sovereign_ops',
  sophia_check_social_channel_readiness: 'sovereign_ops',
  sophia_issue_zai_sovereign_lease: 'sovereign_ops',
  sophia_sync_zai_sovereign_oracle: 'sovereign_ops',
};

const TOOL_SCOPE_MAP: Record<SophiaMcpToolName, string> = {
  sophia_zai_hunt_deals: 'video:read',
  sophia_sync_master_347_policy_ledger: 'video:read',
  sophia_zai_reconcile_direct_usd: 'video:read',
  sophia_ingest_zai_handoff: 'video:write',
  sophia_plan_1long_3short_funnel: 'video:write',
  sophia_score_video_conversion: 'video:read',
  sophia_export_fcpxml_110: 'video:write',
  sophia_list_inspiration_workflows: 'video:read',
  sophia_run_vlm_5pass_qa_critic: 'video:read',
  sophia_sign_c2pa_mp4_credentials: 'video:write',
  sophia_compute_prime_schedule: 'video:read',
  sophia_execute_marketing_campaign: 'video:write',
  sophia_compile_geo_seo_pack: 'video:write',
  sophia_pull_marketing_telemetry: 'video:read',
  sophia_check_byok_balance: 'video:read',
  sophia_check_social_channel_readiness: 'video:read',
  sophia_issue_zai_sovereign_lease: 'MASTER · video:write',
  sophia_sync_zai_sovereign_oracle: 'MASTER · video:write',
};

const PILLARS: readonly {
  readonly id: TacticalPillarId;
  readonly labelVi: string;
  readonly labelEn: string;
}[] = [
  { id: 'all', labelVi: 'Tất Cả 18', labelEn: 'All 18' },
  { id: 'deal_intel', labelVi: 'Tình Báo Kèo & Đối Soát', labelEn: 'Deal Intel & Reconcile' },
  { id: 'video_funnel', labelVi: 'Phễu Video & NLE', labelEn: 'Video Funnel & NLE' },
  { id: 'deai_qa', labelVi: 'De-AI QA & C2PA', labelEn: 'De-AI QA & C2PA' },
  { id: 'distribution', labelVi: 'Phân Phối & Telemetry', labelEn: 'Distribution & Telemetry' },
  { id: 'sovereign_ops', labelVi: 'Vận Hành Sovereign', labelEn: 'Sovereign Ops' },
];

function buildToolPrompt(tool: McpToolDescriptor, isVi: boolean): string {
  if (isVi) {
    return `Gọi công cụ MCP "${tool.name}" với đầu vào hợp lệ cho chiến dịch Direct-Brand hiện tại (${tool.description}) và trả về kết quả JSON có cấu trúc.`;
  }
  return `Invoke MCP tool "${tool.name}" with validated inputs for the active Direct-Brand campaign (${tool.description}) and return the structured JSON result.`;
}

export function ZaiSovereign18ToolsMatrix({ locale }: ZaiSovereign18ToolsMatrixProps) {
  const isVi = locale === 'vi';
  const [activePillar, setActivePillar] = useState<TacticalPillarId>('all');
  const [copiedTool, setCopiedTool] = useState<string | null>(null);
  const [copyErrorTool, setCopyErrorTool] = useState<string | null>(null);

  const visibleTools = useMemo(() => {
    if (activePillar === 'all') return MCP_TOOL_DESCRIPTORS;
    return MCP_TOOL_DESCRIPTORS.filter(
      (tool) => (TOOL_PILLAR_MAP[tool.name] ?? 'sovereign_ops') === activePillar,
    );
  }, [activePillar]);

  const handleCopyToolPrompt = async (tool: McpToolDescriptor) => {
    setCopyErrorTool(null);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setCopyErrorTool(tool.name);
        return;
      }
      await navigator.clipboard.writeText(buildToolPrompt(tool, isVi));
      setCopiedTool(tool.name);
      window.setTimeout(() => {
        setCopiedTool((prev) => (prev === tool.name ? null : prev));
      }, 2000);
    } catch {
      setCopyErrorTool(tool.name);
    }
  };

  return (
    <section
      data-testid="zai-sovereign-18-tools-matrix"
      aria-labelledby="zai-18-tools-heading"
      className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 id="zai-18-tools-heading" className="text-base font-bold text-foreground">
            {isVi
              ? `Vùng 4 · Ma Trận ${MCP_TOOL_DESCRIPTORS.length} Công Cụ MCP Chủ Quyền`
              : `Zone 4 · Sovereign ${MCP_TOOL_DESCRIPTORS.length}-Tool MCP Matrix`}
          </h3>
          <p className="text-xs text-muted-foreground">
            {isVi
              ? 'Lọc theo 5 trụ cột chiến thuật và sao chép nhanh prompt gọi từng công cụ MCP.'
              : 'Filter across 5 tactical pillars and copy a ready-to-run prompt for any MCP tool.'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-semibold tabular-nums text-foreground">
          <Wrench className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          {visibleTools.length} / {MCP_TOOL_DESCRIPTORS.length}
        </span>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={isVi ? 'Lọc trụ cột MCP' : 'Filter MCP pillars'}>
        {PILLARS.map((pillar) => {
          const active = pillar.id === activePillar;
          return (
            <button
              key={pillar.id}
              type="button"
              aria-pressed={active}
              onClick={() => setActivePillar(pillar.id)}
              className={`inline-flex min-h-[44px] items-center rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                active
                  ? 'border-primary/30 bg-primary text-primary-foreground shadow-sm'
                  : 'border-border bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {isVi ? pillar.labelVi : pillar.labelEn}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {visibleTools.map((tool) => {
          const scope = TOOL_SCOPE_MAP[tool.name] ?? 'video:read';
          const isCopied = copiedTool === tool.name;
          return (
            <article
              key={tool.name}
              data-testid={`mcp-tool-card-${tool.name}`}
              className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-muted/50 p-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                    {tool.name}
                  </code>
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary">
                    {scope}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {tool.description}
                </p>
              </div>

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => void handleCopyToolPrompt(tool)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {isVi ? 'Đã Chép Prompt Tool' : 'Tool Prompt Copied'}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {isVi ? 'Chép Prompt Tool' : 'Copy Tool Prompt'}
                    </>
                  )}
                </button>
                {copyErrorTool === tool.name && (
                  <p role="alert" className="text-xs font-medium text-destructive">
                    {isVi
                      ? 'Trình duyệt chặn clipboard — hãy thử lại.'
                      : 'Clipboard write blocked — please try again.'}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
