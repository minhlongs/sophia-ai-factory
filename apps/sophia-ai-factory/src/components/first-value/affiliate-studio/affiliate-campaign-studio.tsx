'use client';

/**
 * Affiliate Campaign Studio Container (Steps 0–6 for Private Beta).
 *
 * Orchestrates:
 * - Overview (`#overview`)
 * - Step 1: Customer BYOK OpenRouter API Key (`#api-keys`)
 * - Steps 2 & 3: Crypto / SaaS Vertical + Affiliate Offer (`#affiliate-offers`)
 * - Step 4: AI Campaign Generator (`#campaigns`)
 * - Step 5: Content Workspace — Edit, Save, Approve, Export (`#content-factory`)
 * - Step 6: Revenue Analytics & Partner Performance Ledger (`#revenue-analytics`)
 * - Feedback + Support & Data Deletion (`#support-deletion`)
 *
 * @module components/first-value/affiliate-studio/affiliate-campaign-studio
 */

import { useState } from 'react';
import type {
  AffiliateRevenueSnapshot,
  AffiliateStudioSnapshot,
} from '@/land/first-value/pilot-affiliate-studio-revenue';
import type { AffiliateCampaignPack } from '@/seed/ai/affiliate-campaign-prompt';
import type {
  PilotAffiliateLinkSummary,
  PilotMp4ExportSummary,
  PilotStatusSnapshot,
} from '@/seed/pilot/pilot-access-policy';
import type { HonestValidationReceipt } from '@/tree/byok/honest-validation-receipt';
import type { DurableFirstValueReview } from '@/tree/first-value/first-value-review-repo';
import type { PilotAffiliateCampaignRecord } from '@/tree/first-value/pilot-affiliate-studio-repo';
import { FirstValueByokCard } from '../first-value-byok-card';
import {
  FirstValueFeedbackCard,
  type PilotFeedbackCategory,
} from '../first-value-feedback-card';
import { FirstValueManualPublishCard } from '../first-value-manual-publish-card';
import { FirstValueMp4AffiliateCard } from '../first-value-mp4-affiliate-card';
import { FirstValuePilotBanner } from '../first-value-pilot-banner';
import {
  FirstValueSupportCard,
  type SupportRequestKind,
  type SupportSubmissionReceipt,
} from '../first-value-support-card';
import {
  AffiliateCampaignGeneratorCard,
  resolveDefaultContentLocaleForMarket,
  type CampaignContentLocale,
} from './affiliate-campaign-generator-card';
import { AffiliateContentWorkspaceCard } from './affiliate-content-workspace-card';
import { AffiliateOffersCard, type NewAffiliateOfferInput } from './affiliate-offers-card';
import { AffiliateOverviewCard } from './affiliate-overview-card';
import {
  RdStudioWorkspaceBar,
  type RdStudioTabId,
} from './rd-studio-workspace-bar';
import { StudioAlgorithmsPanel } from './studio-algorithms-panel';
import {
  AffiliateRevenueDashboardCard,
  type RecordPerformanceFormInput,
} from './affiliate-revenue-dashboard-card';

const EMPTY_REVENUE: AffiliateRevenueSnapshot = {
  partnerFeedStatus: 'NOT_CONNECTED',
  connectedNetworks: [],
  totalCampaigns: 0,
  approvedCampaigns: 0,
  clicksCount: null,
  clicksSource: 'NOT_CONNECTED',
  signupsCount: 0,
  qualifiedConversions: 0,
  pendingCommissionUsd: 0,
  confirmedCommissionUsd: 0,
  estimatedAiCostUsd: 0,
  netRevenueUsd: 0,
  currency: 'USD',
  isMultiCurrency: false,
  domainBReconciliation: null,
};

export interface AffiliateCampaignStudioProps {
  readonly orgId: string;
  readonly pilot: PilotStatusSnapshot | null;
  readonly studio: AffiliateStudioSnapshot | null;
  readonly fallbackReview?: DurableFirstValueReview | null;
  readonly byokConfigured: boolean;
  readonly receipt: HonestValidationReceipt | null;
  readonly busy: boolean;
  readonly errorMessage: string | null;
  readonly errorPrefix: string;
  readonly postAction: (
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ) => Promise<Record<string, unknown> | null>;
  readonly onReloadStatus: () => Promise<void>;
  readonly onAcceptPilotTerms: () => Promise<void>;
  readonly onSavePilotKey: (apiKey: string) => Promise<boolean>;
  readonly onClearPilotKey: () => Promise<boolean>;
  readonly onSubmitFeedback: (input: {
    readonly rating: number;
    readonly category: PilotFeedbackCategory;
    readonly comment: string;
    readonly screenshotDataUrl?: string | null;
  }) => Promise<boolean>;
  readonly onSubmitSupportRequest: (input: {
    readonly requestType: SupportRequestKind;
    readonly subject: string;
    readonly details: string;
  }) => Promise<SupportSubmissionReceipt | null>;
}

function buildVideoScriptReview(
  activeCampaign: PilotAffiliateCampaignRecord | null,
  fallbackReview: DurableFirstValueReview | null | undefined,
): DurableFirstValueReview | null {
  if (!activeCampaign) return fallbackReview ?? null;
  const reviewState =
    activeCampaign.reviewState === 'approved'
      ? 'accepted'
      : activeCampaign.reviewState === 'rejected'
        ? 'rejected'
        : 'pending_review';
  return {
    artifactId: activeCampaign.id,
    orgId: activeCampaign.orgId,
    userId: activeCampaign.userId,
    missionId: activeCampaign.offerId,
    idempotencyKey: activeCampaign.idempotencyKey,
    payloadHash: activeCampaign.payloadHash,
    reviewState,
    version: activeCampaign.version,
    provenance: activeCampaign.provenance,
    provenanceLabel: activeCampaign.provenanceLabel,
    topic: activeCampaign.campaignName,
    audience: activeCampaign.targetMarket,
    durationSec: activeCampaign.pack.shortFormScript.total_duration,
    publicPublished: false,
    mcuCharged: 0,
    mcuAccountingRef: 'pilot:customer_byok',
    privateArtifactRef: `private://${activeCampaign.orgId}/campaign/${activeCampaign.id}`,
    receiptId: 'pilot:customer_byok',
    script: activeCampaign.pack.shortFormScript,
    acceptedAtIso: activeCampaign.approvedAtIso,
    acceptedByUserId: activeCampaign.approvedByUserId,
    rejectedAtIso: activeCampaign.rejectedAtIso,
    rejectionReason: activeCampaign.rejectionReason,
    createdAtIso: activeCampaign.createdAtIso,
    updatedAtIso: activeCampaign.updatedAtIso,
  };
}

function useCampaignStudioHandlers(params: {
  readonly orgId: string;
  readonly postAction: AffiliateCampaignStudioProps['postAction'];
  readonly onReloadStatus: AffiliateCampaignStudioProps['onReloadStatus'];
  readonly activeOffer: AffiliateStudioSnapshot['offers'][number] | null;
  readonly activeCampaign: PilotAffiliateCampaignRecord | null;
  readonly selectedOfferId: string | null;
  readonly setSelectedOfferId: (id: string | null) => void;
  readonly setSelectedCampaignId: (id: string | null) => void;
  readonly setExportPayload: (payload: string | null) => void;
}) {
  const {
    orgId,
    postAction,
    onReloadStatus,
    activeOffer,
    activeCampaign,
    selectedOfferId,
    setSelectedOfferId,
    setSelectedCampaignId,
    setExportPayload,
  } = params;

  async function handleSaveOffer(input: NewAffiliateOfferInput): Promise<boolean> {
    const res = await postAction({ action: 'save_affiliate_offer', orgId, ...input });
    const saved = res?.offer as { id?: string } | undefined;
    if (saved?.id) {
      setSelectedOfferId(saved.id);
      await onReloadStatus();
      return true;
    }
    return false;
  }

  async function handleArchiveOffer(offerId: string): Promise<boolean> {
    const res = await postAction({ action: 'archive_affiliate_offer', orgId, offerId });
    if (res?.archived) {
      if (selectedOfferId === offerId) setSelectedOfferId(null);
      await onReloadStatus();
      return true;
    }
    return false;
  }

  async function handleGenerateCampaign(
    durationSec: number,
    contentLocale?: CampaignContentLocale,
  ): Promise<void> {
    if (!activeOffer) return;
    const effectiveLocale =
      contentLocale ?? resolveDefaultContentLocaleForMarket(activeOffer.targetMarket);
    const key = `aff-gen-${crypto.randomUUID()}`;
    const res = await postAction(
      {
        action: 'generate_affiliate_campaign',
        orgId,
        offerId: activeOffer.id,
        durationSec,
        locale: effectiveLocale,
        contentLanguage: effectiveLocale,
        provenance: 'live_provider',
        idempotencyKey: key,
      },
      key,
    );
    const created = res?.campaign as PilotAffiliateCampaignRecord | undefined;
    if (created?.id) {
      setSelectedCampaignId(created.id);
      setExportPayload(null);
      await onReloadStatus();
    }
  }

  async function handleSaveEdit(pack: AffiliateCampaignPack): Promise<boolean> {
    if (!activeCampaign) return false;
    const effectiveLocale =
      pack.contentLanguage ??
      activeCampaign.pack.contentLanguage ??
      resolveDefaultContentLocaleForMarket(activeCampaign.targetMarket);
    const key = `aff-edit-${crypto.randomUUID()}`;
    const res = await postAction(
      {
        action: 'edit_affiliate_campaign',
        orgId,
        campaignId: activeCampaign.id,
        expectedVersion: activeCampaign.version,
        pack,
        locale: effectiveLocale,
        contentLanguage: effectiveLocale,
        idempotencyKey: key,
      },
      key,
    );
    if (res?.campaign) {
      await onReloadStatus();
      return true;
    }
    return false;
  }

  async function handleApprove(): Promise<boolean> {
    if (!activeCampaign) return false;
    const key = `aff-approve-${crypto.randomUUID()}`;
    const res = await postAction(
      {
        action: 'approve_affiliate_campaign',
        orgId,
        campaignId: activeCampaign.id,
        expectedVersion: activeCampaign.version,
        explicitUserAction: true,
        idempotencyKey: key,
      },
      key,
    );
    if (res?.campaign) {
      await onReloadStatus();
      return true;
    }
    return false;
  }

  async function handleExport(format: 'markdown' | 'json'): Promise<void> {
    if (!activeCampaign) return;
    const key = `aff-export-${crypto.randomUUID()}`;
    const res = await postAction(
      { action: 'export_affiliate_campaign', orgId, campaignId: activeCampaign.id, format, idempotencyKey: key },
      key,
    );
    const exp = res?.export as { content?: unknown } | undefined;
    if (exp?.content !== undefined) {
      setExportPayload(
        typeof exp.content === 'string' ? exp.content : JSON.stringify(exp.content, null, 2),
      );
    }
  }

  async function handleRecordPerformance(input: RecordPerformanceFormInput): Promise<boolean> {
    const res = await postAction({ action: 'record_partner_performance', orgId, ...input });
    if (res?.performanceEntry) {
      await onReloadStatus();
      return true;
    }
    return false;
  }

  return {
    handleSaveOffer,
    handleArchiveOffer,
    handleGenerateCampaign,
    handleSaveEdit,
    handleApprove,
    handleExport,
    handleRecordPerformance,
  };
}

function useStudioMediaHandlers(params: {
  readonly orgId: string;
  readonly postAction: AffiliateCampaignStudioProps['postAction'];
  readonly onReloadStatus: AffiliateCampaignStudioProps['onReloadStatus'];
  readonly artifactId: string | null;
}) {
  const { orgId, postAction, onReloadStatus, artifactId } = params;

  async function handleCreateAffiliateShortlink(input: {
    readonly destinationUrl: string;
    readonly ctaText: string;
    readonly networkHint:
      | 'generic'
      | 'shopee'
      | 'tiktok_shop'
      | 'accesstrade'
      | 'clickbank'
      | 'amazon'
      | 'awin';
    readonly disclosureTag: '#QuảngCáo' | '#ad';
  }): Promise<PilotAffiliateLinkSummary | null> {
    const res = await postAction({
      action: 'create_affiliate_shortlink',
      orgId,
      artifactId,
      ...input,
    });
    const link = res?.affiliateLink as PilotAffiliateLinkSummary | undefined;
    if (link?.id) {
      await onReloadStatus();
      return link;
    }
    return null;
  }

  async function handleRecordBrowserMp4(input: {
    readonly artifactId: string;
    readonly sha256Hex: string;
    readonly byteSize: number;
    readonly durationSec: number;
    readonly width: number;
    readonly height: number;
    readonly ctaText: string;
    readonly shortCode: string;
    readonly referralUrl: string;
  }): Promise<boolean> {
    const res = await postAction({ action: 'record_mp4_export', orgId, ...input });
    if (res?.mp4Export) {
      await onReloadStatus();
      return true;
    }
    return false;
  }

  async function handleSaveHeyGenKey(apiKey: string): Promise<boolean> {
    const res = await postAction({ action: 'save_byok_key', orgId, provider: 'heygen', apiKey });
    if (res?.heygenByokConfigured) {
      await onReloadStatus();
      return true;
    }
    return false;
  }

  async function handleClearHeyGenKey(): Promise<boolean> {
    const res = await postAction({ action: 'clear_byok_key', orgId, provider: 'heygen' });
    if (res && res.heygenByokConfigured === false) {
      await onReloadStatus();
      return true;
    }
    return false;
  }

  async function handleSubmitHeyGenMp4(input: {
    readonly artifactId: string;
    readonly ctaText: string;
    readonly shortCode: string;
    readonly referralUrl: string;
  }): Promise<boolean> {
    const res = await postAction({ action: 'submit_heygen_mp4', orgId, ...input });
    if (res?.mp4Export) {
      await onReloadStatus();
      return true;
    }
    return false;
  }

  async function handlePollHeyGenMp4(exportId: string): Promise<PilotMp4ExportSummary | null> {
    const res = await postAction({ action: 'poll_heygen_mp4', orgId, exportId });
    const polled = (res?.mp4Export as PilotMp4ExportSummary | undefined) ?? null;
    if (polled) {
      await onReloadStatus();
    }
    return polled;
  }

  async function handleRecordManualPublish(input: {
    readonly artifactId: string | null;
    readonly mp4ExportId: string | null;
    readonly linkId: string | null;
    readonly platform: 'tiktok' | 'youtube_shorts' | 'instagram_reels' | 'facebook_reels' | 'other';
    readonly publishedPostUrl: string;
    readonly reportedViews: number | null;
    readonly reportedConversions: number | null;
    readonly reportedCommissionAmount: number | null;
    readonly reportedCommissionCurrency: 'VND' | 'USD' | 'USDT' | null;
    readonly evidenceNote: string | null;
  }): Promise<boolean> {
    const res = await postAction({ action: 'record_manual_publish', orgId, ...input });
    if (res?.manualPublish) {
      await onReloadStatus();
      return true;
    }
    return false;
  }

  return {
    handleCreateAffiliateShortlink,
    handleRecordBrowserMp4,
    handleSaveHeyGenKey,
    handleClearHeyGenKey,
    handleSubmitHeyGenMp4,
    handlePollHeyGenMp4,
    handleRecordManualPublish,
  };
}

function buildActiveCampaignScriptText(
  activeCampaign: PilotAffiliateCampaignRecord | null,
): string {
  if (!activeCampaign) return '';
  return [
    activeCampaign.pack.hook,
    ...activeCampaign.pack.shortFormScript.scenes.map((s) => s.narration),
  ].join(' ');
}

function OpsTabSection({
  revenue,
  campaigns,
  entries,
  busy,
  activeCampaignId,
  feedbackItems,
  supportRequests,
  onRecordPerformance,
  onSubmitFeedback,
  onSubmitSupportRequest,
}: {
  readonly revenue: AffiliateRevenueSnapshot;
  readonly campaigns: readonly PilotAffiliateCampaignRecord[];
  readonly entries: AffiliateStudioSnapshot['performanceEntries'];
  readonly busy: boolean;
  readonly activeCampaignId: string | null;
  readonly feedbackItems: NonNullable<PilotStatusSnapshot['feedbackItems']>;
  readonly supportRequests: NonNullable<PilotStatusSnapshot['supportRequests']>;
  readonly onRecordPerformance: (input: RecordPerformanceFormInput) => Promise<boolean>;
  readonly onSubmitFeedback: AffiliateCampaignStudioProps['onSubmitFeedback'];
  readonly onSubmitSupportRequest: AffiliateCampaignStudioProps['onSubmitSupportRequest'];
}) {
  return (
    <>
      <AffiliateRevenueDashboardCard
        revenue={revenue}
        campaigns={campaigns}
        entries={entries}
        busy={busy}
        onRecordPerformance={onRecordPerformance}
      />
      <FirstValueFeedbackCard
        busy={busy}
        artifactId={activeCampaignId}
        feedbackItems={feedbackItems}
        onSubmitFeedback={onSubmitFeedback}
      />
      <FirstValueSupportCard
        busy={busy}
        requests={supportRequests}
        onSubmitRequest={onSubmitSupportRequest}
      />
    </>
  );
}

export function AffiliateCampaignStudio(props: AffiliateCampaignStudioProps) {
  const offers = props.studio?.offers ?? [];
  const campaigns = props.studio?.campaigns ?? [];
  const entries = props.studio?.performanceEntries ?? [];
  const revenue = props.studio?.revenue ?? EMPTY_REVENUE;

  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [exportPayload, setExportPayload] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<RdStudioTabId>('setup');
  const isTabVisible = (tab: Exclude<RdStudioTabId, 'all'>) =>
    activeTab === 'all' || activeTab === tab;

  const activeOffer =
    offers.find((o) => o.id === selectedOfferId) ?? offers[0] ?? null;
  const activeCampaign: PilotAffiliateCampaignRecord | null =
    campaigns.find((c) => c.id === selectedCampaignId) ?? campaigns[0] ?? null;

  const canGenerate = Boolean(
    props.orgId &&
      activeOffer &&
      props.pilot?.consentAccepted &&
      props.byokConfigured &&
      (props.pilot?.quota.remainingGenerations ?? 0) > 0,
  );

  const videoScriptReview = buildVideoScriptReview(activeCampaign, props.fallbackReview);

  const campaignHandlers = useCampaignStudioHandlers({
    orgId: props.orgId,
    postAction: props.postAction,
    onReloadStatus: props.onReloadStatus,
    activeOffer,
    activeCampaign,
    selectedOfferId,
    setSelectedOfferId,
    setSelectedCampaignId,
    setExportPayload,
  });

  const mediaHandlers = useStudioMediaHandlers({
    orgId: props.orgId,
    postAction: props.postAction,
    onReloadStatus: props.onReloadStatus,
    artifactId: videoScriptReview?.artifactId ?? null,
  });

  return (
    <div className="flex flex-col gap-6">
      {props.pilot && !props.pilot.consentAccepted && (
        <FirstValuePilotBanner
          pilot={props.pilot}
          busy={props.busy}
          onAcceptTerms={props.onAcceptPilotTerms}
        />
      )}

      {props.errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <strong>{props.errorPrefix}:</strong> {props.errorMessage}
        </div>
      )}

      <RdStudioWorkspaceBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        byokConfigured={props.byokConfigured}
        activeOfferName={activeOffer?.productName ?? null}
        activeCampaignTitle={activeCampaign?.campaignName ?? null}
        offersCount={offers.length}
        campaignsCount={campaigns.length}
        hasApprovedCampaign={campaigns.some((c) => c.reviewState === 'approved')}
        hasMp4OrLink={
          (props.pilot?.mp4Exports?.length ?? 0) > 0 ||
          (props.pilot?.affiliateLinks?.length ?? 0) > 0
        }
        hasManualPublish={(props.pilot?.manualPublishes?.length ?? 0) > 0}
      />

      <div className={isTabVisible('setup') ? 'flex flex-col gap-6' : 'hidden'}>
        <AffiliateOverviewCard
          byokConfigured={props.byokConfigured}
          offersCount={offers.length}
          revenue={revenue}
        />

        <div id="api-keys">
          <FirstValueByokCard
            byokConfigured={props.byokConfigured}
            receipt={props.receipt}
            isCustomerByokPilot
            busy={props.busy}
            onSavePilotKey={props.onSavePilotKey}
            onClearPilotKey={props.onClearPilotKey}
          />
        </div>

        <AffiliateOffersCard
          offers={offers}
          selectedOfferId={activeOffer?.id ?? null}
          busy={props.busy}
          onSelectOffer={setSelectedOfferId}
          onSaveOffer={campaignHandlers.handleSaveOffer}
          onArchiveOffer={campaignHandlers.handleArchiveOffer}
        />
      </div>

      <div className={isTabVisible('script') ? 'flex flex-col gap-6' : 'hidden'}>
        <AffiliateCampaignGeneratorCard
          selectedOffer={activeOffer}
          campaigns={campaigns}
          activeCampaignId={activeCampaign?.id ?? null}
          modelId={props.pilot?.modelId ?? 'openai/gpt-4o-mini'}
          canGenerate={canGenerate}
          busy={props.busy}
          onSelectCampaign={(id) => {
            setSelectedCampaignId(id);
            setExportPayload(null);
          }}
          onGenerate={campaignHandlers.handleGenerateCampaign}
        />

        <StudioAlgorithmsPanel
          scriptText={buildActiveCampaignScriptText(activeCampaign)}
          vertical={activeOffer?.vertical ?? 'crypto'}
        />

        <AffiliateContentWorkspaceCard
          campaign={activeCampaign}
          exportPayload={exportPayload}
          busy={props.busy}
          onSaveEdit={campaignHandlers.handleSaveEdit}
          onApprove={campaignHandlers.handleApprove}
          onExport={campaignHandlers.handleExport}
          onGoToStudio={() => setActiveTab('studio')}
        />
      </div>

      <div className={isTabVisible('studio') ? 'flex flex-col gap-6' : 'hidden'}>
        <FirstValueMp4AffiliateCard
          review={videoScriptReview}
          busy={props.busy}
          consentAccepted={Boolean(props.pilot?.consentAccepted)}
          defaultDestinationUrl={activeCampaign?.referralUrl ?? activeOffer?.referralUrl ?? ''}
          defaultCtaText={activeCampaign?.pack.callToAction ?? ''}
          heygenConfigured={Boolean(props.pilot?.heygenByokConfigured)}
          affiliateLinks={props.pilot?.affiliateLinks ?? []}
          mp4Exports={props.pilot?.mp4Exports ?? []}
          onCreateShortlink={mediaHandlers.handleCreateAffiliateShortlink}
          onRecordBrowserMp4={mediaHandlers.handleRecordBrowserMp4}
          onSaveHeyGenKey={mediaHandlers.handleSaveHeyGenKey}
          onClearHeyGenKey={mediaHandlers.handleClearHeyGenKey}
          onSubmitHeyGenMp4={mediaHandlers.handleSubmitHeyGenMp4}
          onPollHeyGenMp4={mediaHandlers.handlePollHeyGenMp4}
        />

        <FirstValueManualPublishCard
          review={videoScriptReview}
          busy={props.busy}
          consentAccepted={Boolean(props.pilot?.consentAccepted)}
          affiliateLinks={props.pilot?.affiliateLinks ?? []}
          mp4Exports={props.pilot?.mp4Exports ?? []}
          manualPublishes={props.pilot?.manualPublishes ?? []}
          onRecordManualPublish={mediaHandlers.handleRecordManualPublish}
        />
      </div>

      <div className={isTabVisible('ops') ? 'flex flex-col gap-6' : 'hidden'}>
        <OpsTabSection
          revenue={revenue}
          campaigns={campaigns}
          entries={entries}
          busy={props.busy}
          activeCampaignId={activeCampaign?.id ?? null}
          feedbackItems={props.pilot?.feedbackItems ?? []}
          supportRequests={props.pilot?.supportRequests ?? []}
          onRecordPerformance={campaignHandlers.handleRecordPerformance}
          onSubmitFeedback={props.onSubmitFeedback}
          onSubmitSupportRequest={props.onSubmitSupportRequest}
        />
      </div>
    </div>
  );
}
