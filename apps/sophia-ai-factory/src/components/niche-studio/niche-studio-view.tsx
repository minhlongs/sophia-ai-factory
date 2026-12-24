/**
 * Niche Studio Client View Component
 *
 * Root dashboard coordinator managing OPC Gate 1 readiness inspection ($0.00),
 * campaign form inputs, storyboard preview, compliance video player mockup,
 * social syndication, A/B hooks, and conversion stats.
 * @module components/niche-studio/niche-studio-view
 */

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  getOpcGate1ReadinessAction,
  type OpcGate1ReadinessReport,
} from '@/forest/actions/opc-readiness-actions';
import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { buildNicheSyndicationPackage } from '@/tree/video/syndication/niche-syndication-builder';
import { generateHookVariants } from '@/tree/video/ab-testing/niche-hook-variant-generator';
import type { NicheSyndicationPackage } from '@/tree/video/syndication/niche-syndication-types';
import type { HookVariantPackage } from '@/tree/video/ab-testing/hook-variant-types';

import { NicheStudioHeader } from './niche-studio-header';
import { NicheGate1ReadinessCard } from './niche-gate1-readiness-card';
import { NicheCampaignForm } from './niche-campaign-form';
import { GeoTrafficLanguageRadarCard } from './geo-traffic-language-radar-card';
import { ZaiDealRadarPanel } from './zai-deal-radar-panel';
import type { ZaiRadarDeal } from '@/tree/affiliate/zai-radar';
import type { GlobalVideoLocale } from '@/seed/i18n/global-video-languages';
import { StoryboardPreviewCard } from './storyboard-preview-card';
import { VideoCompliancePreviewPlayer } from './video-compliance-preview-player';
import { NicheSyndicationPreviewCard } from './niche-syndication-preview-card';
import { NicheHookVariantsCard } from './niche-hook-variants-card';
import { NicheConversionStatsCard } from './niche-conversion-stats-card';
import { SophiaArtifactCanvas } from './sophia-artifact-canvas';
import {
  InlineHandoverRenderPanel,
  type DispatchedHandoverContext,
} from './inline-handover-render-panel';
import { CampaignApprovalQueue } from '@/components/approval-queue/campaign-queue-view';
import { TimelineBrowserPreview } from '@/components/video/timeline-browser-preview';
import { WorkspaceVideoHistoryPanel } from '@/components/video/workspace-video-history-panel';
import {
  buildSceneBuilderProjectFromNichePlan,
  type SceneBuilderProject,
} from '@/components/video-studio/flow-scenebuilder';
import type { SophiaVideoTimeline } from '@/seed/types/video-timeline-schema';
import { nichePlanToVideoTimeline } from '@/tree/video/render/niche-plan-to-timeline';
import {
  scrollElementIntoViewSmooth,
  useNicheTimelineRenderTrigger,
} from './use-niche-timeline-render-trigger';

export interface NicheStudioViewProps {
  /**
   * Campaign identity carried in from a verified offer the customer adopted, so
   * re-submitting the form keeps the existing approval row instead of orphaning
   * the pending draft the offer list is showing.
   */
  adoptedContext?: { offerId: string; campaignId: string };
  /** Jumps directly to the Sophia Flow & Cinema NLE tab inside Video Studio. */
  onOpenFlowNle?: (project?: SceneBuilderProject) => void;
}

interface NichePlanPreviewSectionProps {
  currentPlan: NicheVideoCampaignPlan;
  effectiveWorkspaceId: string;
  activeLocale: 'en' | 'vi';
  isTimelineRendering: boolean;
  timelineRenderStatus: string | null;
  timelineRenderError: string | null;
  dispatchError: string | null;
  syndication: NicheSyndicationPackage | null;
  hookPackage: HookVariantPackage | null;
  selectedHookId: string | null;
  onSelectHook: (id: string) => void;
  onOpenFlowNle?: (timeline: SophiaVideoTimeline) => void;
  onTriggerRender: () => void;
  t: (key: string) => string;
}

function NichePlanPreviewSection({
  currentPlan,
  effectiveWorkspaceId,
  activeLocale,
  isTimelineRendering,
  timelineRenderStatus,
  timelineRenderError,
  dispatchError,
  syndication,
  hookPackage,
  selectedHookId,
  onSelectHook,
  onOpenFlowNle,
  onTriggerRender,
  t,
}: NichePlanPreviewSectionProps) {
  return (
    <>
      <div className="pt-4 border-t border-border/40">
        <TimelineBrowserPreview
          key={currentPlan.planId}
          initialTimeline={nichePlanToVideoTimeline(
            currentPlan,
            effectiveWorkspaceId || 'workspace_default',
          )}
          locale={activeLocale}
          productionRenderMode
          isRendering={isTimelineRendering}
          renderStatusMessage={timelineRenderStatus}
          renderErrorMessage={timelineRenderError ?? dispatchError}
          onOpenFlowNle={onOpenFlowNle}
          onTriggerRender={onTriggerRender}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-border/40">
        <NicheSyndicationPreviewCard syndication={syndication} t={t} />
        <NicheHookVariantsCard
          hookPackage={hookPackage}
          selectedHookId={selectedHookId}
          onSelectHook={onSelectHook}
          t={t}
        />
      </div>
    </>
  );
}

function NicheHistoryAndQueueSection({
  activeLocale,
  effectiveWorkspaceId,
  dispatchedPlanId,
  historyRefreshNonce,
}: {
  activeLocale: 'en' | 'vi';
  effectiveWorkspaceId: string;
  dispatchedPlanId: string | null;
  historyRefreshNonce: number;
}) {
  return (
    <>
      <div className="pt-4 border-t border-border/40">
        <WorkspaceVideoHistoryPanel
          locale={activeLocale}
          refreshKey={`${dispatchedPlanId ?? 'initial'}:${historyRefreshNonce}`}
        />
      </div>
      {Boolean(effectiveWorkspaceId) && (
        <div className="pt-4 border-t border-border/40">
          <CampaignApprovalQueue
            key={`${effectiveWorkspaceId}:${dispatchedPlanId ?? 'initial'}`}
            workspaceId={effectiveWorkspaceId}
          />
        </div>
      )}
    </>
  );
}

function NicheStoryboardColumn({
  currentPlan,
  t,
}: {
  currentPlan: NicheVideoCampaignPlan | null;
  t: (key: string) => string;
}) {
  if (currentPlan) {
    return <StoryboardPreviewCard plan={currentPlan} t={t} />;
  }
  return (
    <div className="p-8 rounded-xl bg-card/60 border border-dashed border-border text-center min-h-[380px] flex flex-col justify-center items-center">
      <span className="text-3xl mb-2">🎬</span>
      <p className="text-xs text-muted-foreground font-medium">{t('storyboardEmpty')}</p>
    </div>
  );
}

export function NicheStudioView({ adoptedContext, onOpenFlowNle }: NicheStudioViewProps = {}) {
  const t = useTranslations('nicheStudio');
  const rawLocale = useLocale();
  const activeLocale: 'en' | 'vi' = rawLocale === 'vi' ? 'vi' : 'en';
  const [targetVideoLocale, setTargetVideoLocale] = useState<GlobalVideoLocale>(activeLocale);
  const [readinessReport, setReadinessReport] = useState<OpcGate1ReadinessReport | null>(null);
  const [isReadinessLoading, setIsReadinessLoading] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<NicheVideoCampaignPlan | null>(null);
  const [dispatchedPlanId, setDispatchedPlanId] = useState<string | null>(null);
  const [dispatchedHandover, setDispatchedHandover] = useState<DispatchedHandoverContext | null>(null);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [syndication, setSyndication] = useState<NicheSyndicationPackage | null>(null);
  const [hookPackage, setHookPackage] = useState<HookVariantPackage | null>(null);
  const [selectedHookId, setSelectedHookId] = useState<string | null>(null);
  const [selectedZaiDeal, setSelectedZaiDeal] = useState<ZaiRadarDeal | null>(null);
  const [historyRefreshNonce, setHistoryRefreshNonce] = useState(0);

  const refreshReadiness = useCallback(async () => {
    setIsReadinessLoading(true);
    const res = await getOpcGate1ReadinessAction();
    if (res.success && res.data) {
      setReadinessReport(res.data);
    }
    setIsReadinessLoading(false);
  }, []);

  useEffect(() => {
    void refreshReadiness();
  }, [refreshReadiness]);

  const handlePlanGenerated = (plan: NicheVideoCampaignPlan) => {
    setCurrentPlan(plan);
    setSyndication(buildNicheSyndicationPackage(plan, activeLocale));
    const hooks = generateHookVariants(plan, activeLocale);
    setHookPackage(hooks);
    setSelectedHookId(hooks.recommendedVariantId);
  };

  const handleDispatched = (planId: string) => {
    setDispatchedPlanId(planId);
    void refreshReadiness();
  };

  const effectiveWorkspaceId =
    readinessReport?.workspaceId || dispatchedHandover?.workspaceId || '';

  const {
    isTimelineRendering,
    timelineRenderStatus,
    timelineRenderError,
    handoverRefreshNonce,
    resetTimelineRenderFeedback,
    handleTimelineTriggerRender,
  } = useNicheTimelineRenderTrigger({
    dispatchedHandover,
    effectiveWorkspaceId,
    dispatchError,
    locale: activeLocale,
    refreshReadiness,
  });

  const handleDispatchedDetails = useCallback(
    (details: DispatchedHandoverContext | null) => {
      setDispatchedHandover(details);
      resetTimelineRenderFeedback();
      if (details) {
        scrollElementIntoViewSmooth('inline-handover-render-panel');
      }
    },
    [resetTimelineRenderFeedback],
  );

  const handleLoadZaiDeal = useCallback((deal: ZaiRadarDeal) => {
    setSelectedZaiDeal(deal);
    scrollElementIntoViewSmooth('niche-campaign-form');
  }, []);

  const handleOpenFlowNle = useCallback(
    (editedTimeline?: SophiaVideoTimeline) => {
      if (!onOpenFlowNle) return;
      if (!currentPlan) {
        onOpenFlowNle();
        return;
      }
      onOpenFlowNle(
        buildSceneBuilderProjectFromNichePlan({
          plan: currentPlan,
          timeline: editedTimeline ?? null,
          handover: dispatchedHandover,
          locale: activeLocale,
        }),
      );
    },
    [onOpenFlowNle, currentPlan, dispatchedHandover, activeLocale],
  );

  const handleHandoverStatusChanged = useCallback(() => {
    setHistoryRefreshNonce((n) => n + 1);
    void refreshReadiness();
  }, [refreshReadiness]);

  const niche = currentPlan?.blueprint.niche === 'crypto_global' ? 'crypto_global' : 'saas_global';

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <NicheStudioHeader
        t={t}
        renderReady={Boolean(readinessReport?.renderReady)}
        locale={activeLocale}
      />
      <NicheConversionStatsCard niche={niche} t={t} />
      <SophiaArtifactCanvas t={t} locale={activeLocale} />
      <GeoTrafficLanguageRadarCard
        uiLocale={activeLocale}
        selectedVideoLocale={targetVideoLocale}
        onSelectVideoLocale={setTargetVideoLocale}
      />
      <ZaiDealRadarPanel
        locale={activeLocale}
        onLoadDeal={handleLoadZaiDeal}
        loadedDealSlug={selectedZaiDeal?.slug ?? null}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          id="niche-campaign-form"
          data-target-video-locale={targetVideoLocale}
          className="lg:col-span-5 space-y-4 scroll-mt-6"
        >
          <NicheGate1ReadinessCard
            report={readinessReport}
            isLoading={isReadinessLoading}
            onRefresh={refreshReadiness}
            onReportUpdated={setReadinessReport}
            t={t}
          />
          <NicheCampaignForm
            onPlanGenerated={handlePlanGenerated}
            onDispatched={handleDispatched}
            onDispatchedDetails={handleDispatchedDetails}
            onDispatchError={setDispatchError}
            onOfferSaved={setReadinessReport}
            readinessReport={readinessReport}
            defaultLocale={activeLocale}
            locale={targetVideoLocale === 'vi' ? 'vi' : 'en'}
            videoLanguage={targetVideoLocale}
            adoptedContext={adoptedContext}
            prefilledZaiDeal={selectedZaiDeal}
            t={t}
          />
        </div>
        <div className="lg:col-span-4 space-y-4">
          <NicheStoryboardColumn currentPlan={currentPlan} t={t} />
        </div>
        <div className="lg:col-span-3">
          <VideoCompliancePreviewPlayer
            plan={currentPlan}
            dispatchedPlanId={dispatchedPlanId}
            t={t}
          />
        </div>
      </div>
      {dispatchedHandover && Boolean(effectiveWorkspaceId) && (
        <InlineHandoverRenderPanel
          workspaceId={effectiveWorkspaceId}
          context={dispatchedHandover}
          syndication={syndication}
          locale={activeLocale}
          refreshNonce={handoverRefreshNonce}
          onStatusChanged={handleHandoverStatusChanged}
          onOpenFlowNle={onOpenFlowNle ? () => handleOpenFlowNle() : undefined}
        />
      )}
      {currentPlan && (
        <NichePlanPreviewSection
          currentPlan={currentPlan}
          effectiveWorkspaceId={effectiveWorkspaceId}
          activeLocale={activeLocale}
          isTimelineRendering={isTimelineRendering}
          timelineRenderStatus={timelineRenderStatus}
          timelineRenderError={timelineRenderError}
          dispatchError={dispatchError}
          syndication={syndication}
          hookPackage={hookPackage}
          selectedHookId={selectedHookId}
          onSelectHook={setSelectedHookId}
          onOpenFlowNle={onOpenFlowNle ? (tl) => handleOpenFlowNle(tl) : undefined}
          onTriggerRender={() => void handleTimelineTriggerRender()}
          t={t}
        />
      )}
      <NicheHistoryAndQueueSection
        activeLocale={activeLocale}
        effectiveWorkspaceId={effectiveWorkspaceId}
        dispatchedPlanId={dispatchedPlanId}
        historyRefreshNonce={historyRefreshNonce}
      />
    </div>
  );
}
