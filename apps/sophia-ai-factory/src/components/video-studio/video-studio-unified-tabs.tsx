/**
 * Unified Video Studio Tabs — makes the 8-Node Sun Tzu KOL Video Factory the
 * #1 primary default experience inside `/[locale]/video-studio`, while keeping
 * HeyGen Quick Studio preserved in Tab 2 with zero broken routes.
 *
 * @module components/video-studio/video-studio-unified-tabs
 */

'use client';

import React, { useState } from 'react';
import { Bot, Clapperboard, Film, Scissors, Sparkles } from 'lucide-react';
import { NicheStudioView } from '@/components/niche-studio/niche-studio-view';
import {
  AgenticMcpWorkflowsPanel,
  type ZaiSovereignCockpitSnapshot,
} from '@/components/video-studio/agentic-mcp-gallery';
import {
  SophiaFlowSceneBuilder,
  type SceneBuilderProject,
} from '@/components/video-studio/flow-scenebuilder';
import { HeygenV3ByokStudio } from '@/components/video-studio/heygen-v3-byok-studio';
import { HyperFramesMotionStudioCard } from '@/components/video-studio/hyperframes-motion-studio';
import { ShortsClipperAndMatrixPanel } from '@/components/video-studio/shorts-clipper';
import { WorkspaceVideoHistoryPanel } from '@/components/video/workspace-video-history-panel';
import { OpcFiveStageAutopilotRail } from '@/components/opc/opc-five-stage-autopilot-rail';

type VideoStudioTabId = 'suntzu' | 'agentic_mcp' | 'flow_nle' | 'shorts_clipper' | 'heygen_quick';

export interface VideoStudioUnifiedTabsProps {
  locale: 'vi' | 'en';
  userTier: string;
  adoptedContext?: { offerId: string; campaignId: string };
  cockpitSnapshot?: ZaiSovereignCockpitSnapshot;
}

function StudioTabButton({
  selected,
  onClick,
  icon,
  label,
  legacy = false,
}: {
  selected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  legacy?: boolean;
}) {
  const stateClasses = legacy
    ? selected
      ? 'bg-secondary text-secondary-foreground shadow-sm'
      : 'border border-dashed border-border/70 text-muted-foreground/80 hover:text-foreground hover:bg-muted/40'
    : selected
      ? 'bg-primary text-primary-foreground shadow-sm'
      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50';
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl ${legacy ? 'px-3.5 font-medium' : 'px-4 font-bold'} py-2 text-xs transition-colors ${stateClasses}`}
    >
      {icon}
      {label}
    </button>
  );
}

function OpcStudioGuidedBanner({ isVi }: { isVi: boolean }) {
  const tracks = isVi
    ? [
        {
          title: 'Lộ trình Web Không Code (Tab 1)',
          body: 'Chọn kèo trong 347 hãng SaaS Direct-Brand → Đúc gói 4K ngay trên trình duyệt ($0.00 nháp).',
        },
        {
          title: 'Lộ trình Buồng Lái Chủ Soái CLI (Tab 2)',
          body: 'Chạy /zai-play → /zai-atoz → /zai-opc từ Terminal; gói 4K tự đồng bộ lên Cổng Duyệt (/dashboard/approvals).',
        },
        {
          title: 'Công Cụ Chuyên Sâu (Tab 3–5)',
          body: 'Bàn dựng Flow NLE 60fps & Shorts Clipper chỉ dùng khi bạn muốn can thiệp hậu kỳ thủ công.',
        },
      ]
    : [
        {
          title: 'Web No-Code Track (Tab 1)',
          body: 'Pick from 347 Direct-Brand SaaS deals → Produce 4K packs directly in your browser ($0.00 draft).',
        },
        {
          title: 'CLI Master War-Room Track (Tab 2)',
          body: 'Run /zai-play → /zai-atoz → /zai-opc in Terminal; packs auto-sync to Approvals (/dashboard/approvals).',
        },
        {
          title: 'Post-Production Tools (Tabs 3–5)',
          body: 'Flow NLE 60fps & Shorts Clipper are optional pro tools when you want manual post-production edits.',
        },
      ];

  return (
    <div
      data-testid="opc-studio-guided-banner"
      className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 text-xs shadow-sm md:grid-cols-3"
    >
      {tracks.map((track) => (
        <div key={track.title} className="space-y-1">
          <p className="font-bold text-foreground">{track.title}</p>
          <p className="leading-relaxed text-muted-foreground">{track.body}</p>
        </div>
      ))}
    </div>
  );
}

export function VideoStudioUnifiedTabs({
  locale,
  userTier,
  adoptedContext,
  cockpitSnapshot,
}: VideoStudioUnifiedTabsProps) {
  const isVi = locale === 'vi';
  const [activeTab, setActiveTab] = useState<VideoStudioTabId>('suntzu');
  const [visitedTabs, setVisitedTabs] = useState<ReadonlySet<VideoStudioTabId>>(
    () => new Set<VideoStudioTabId>(['suntzu']),
  );
  const [flowProject, setFlowProject] = useState<SceneBuilderProject | undefined>(undefined);
  const [flowProjectSyncNonce, setFlowProjectSyncNonce] = useState(0);

  const selectTab = (tab: VideoStudioTabId) => {
    setActiveTab(tab);
    setVisitedTabs((prev) => (prev.has(tab) ? prev : new Set(prev).add(tab)));
  };

  const handleOpenFlowNle = (project?: SceneBuilderProject) => {
    if (project) {
      setFlowProject(project);
      setFlowProjectSyncNonce((n) => n + 1);
    }
    selectTab('flow_nle');
  };

  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-7xl space-y-4 px-4 pt-6 sm:px-6">
        <OpcFiveStageAutopilotRail locale={locale} activeStage={2} />
        <OpcStudioGuidedBanner isVi={isVi} />

        <div
          role="tablist"
          aria-label={isVi ? 'Chế độ Video Studio' : 'Video Studio Mode'}
          className="inline-flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-1.5 shadow-sm"
        >
          <StudioTabButton
            selected={activeTab === 'suntzu'}
            onClick={() => selectTab('suntzu')}
            icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
            label={isVi ? '8-Node Sun Tzu KOL Factory (Mặc định)' : '8-Node Sun Tzu KOL Factory (Default)'}
          />
          <StudioTabButton
            selected={activeTab === 'agentic_mcp'}
            onClick={() => selectTab('agentic_mcp')}
            icon={<Bot className="h-4 w-4" aria-hidden="true" />}
            label={
              isVi
                ? 'Bộ Não Chỉ Huy ZAi · /zai-atoz & 18 MCP'
                : 'ZAi Command Brain · /zai-atoz & 18 MCP'
            }
          />
          <StudioTabButton
            selected={activeTab === 'flow_nle'}
            onClick={() => selectTab('flow_nle')}
            icon={<Film className="h-4 w-4" aria-hidden="true" />}
            label={
              isVi
                ? 'Bàn Dựng Sophia Flow & Cinema NLE (60fps GPU)'
                : 'Sophia Flow & Cinema NLE (60fps GPU)'
            }
          />
          <StudioTabButton
            selected={activeTab === 'shorts_clipper'}
            onClick={() => selectTab('shorts_clipper')}
            icon={<Scissors className="h-4 w-4" aria-hidden="true" />}
            label={
              isVi
                ? 'Cắt Short 9:16 & Ma Trận 3-Hook · 1-Key FAL'
                : '9:16 Shorts Clipper & 3-Hook Matrix'
            }
          />
          <StudioTabButton
            selected={activeTab === 'heygen_quick'}
            onClick={() => selectTab('heygen_quick')}
            icon={<Clapperboard className="h-4 w-4" aria-hidden="true" />}
            label={isVi ? 'Tùy chọn cũ: HeyGen Quick Studio' : 'Legacy Optional: HeyGen Quick Studio'}
            legacy
          />
        </div>
      </div>

      {visitedTabs.has('suntzu') && (
        <div
          hidden={activeTab !== 'suntzu'}
          className={activeTab === 'suntzu' ? 'block' : 'hidden'}
        >
          <NicheStudioView
            adoptedContext={adoptedContext}
            onOpenFlowNle={handleOpenFlowNle}
          />
        </div>
      )}
      {visitedTabs.has('flow_nle') && (
        <div
          hidden={activeTab !== 'flow_nle'}
          className={activeTab === 'flow_nle' ? 'block' : 'hidden'}
        >
          <SophiaFlowSceneBuilder
            locale={locale}
            initialProject={flowProject}
            projectSyncNonce={flowProjectSyncNonce}
            isActive={activeTab === 'flow_nle'}
          />
          <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-10">
            <HyperFramesMotionStudioCard locale={locale} />
          </div>
        </div>
      )}
      {visitedTabs.has('shorts_clipper') && (
        <div
          hidden={activeTab !== 'shorts_clipper'}
          className={activeTab === 'shorts_clipper' ? 'block' : 'hidden'}
        >
          <ShortsClipperAndMatrixPanel locale={locale} />
        </div>
      )}
      {visitedTabs.has('agentic_mcp') && (
        <div
          hidden={activeTab !== 'agentic_mcp'}
          className={activeTab === 'agentic_mcp' ? 'mx-auto max-w-7xl px-4 sm:px-6 pb-10' : 'hidden'}
        >
          <AgenticMcpWorkflowsPanel
            locale={locale}
            userTier={userTier}
            cockpitSnapshot={cockpitSnapshot}
            onOpenFlowNle={() => handleOpenFlowNle()}
          />
        </div>
      )}
      {visitedTabs.has('heygen_quick') && (
        <div
          hidden={activeTab !== 'heygen_quick'}
          className={activeTab === 'heygen_quick' ? 'space-y-8' : 'hidden'}
        >
          <HeygenV3ByokStudio locale={locale} userTier={userTier} />
          <div className="mx-auto max-w-3xl px-4 pb-8">
            <WorkspaceVideoHistoryPanel locale={locale} />
          </div>
        </div>
      )}
    </div>
  );
}
