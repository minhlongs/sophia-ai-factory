'use client';

/**
 * Step 5 of Customer Pilot Validation:
 * - Attach CTA + Verified Affiliate Destination URL -> mint live `/api/r/[code]` shortlink
 * - Export real H.264/AVC1 `.mp4` (1-Key Browser MP4 default + Optional HeyGen BYOK Avatar MP4)
 *
 * @module components/first-value/first-value-mp4-affiliate-card
 */

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useTranslations } from 'next-intl';
import type { DurableFirstValueReview } from '@/tree/first-value/first-value-review-repo';
import type {
  PilotAffiliateLinkSummary,
  PilotMp4ExportSummary,
} from '@/seed/pilot/pilot-access-policy';
import {
  renderAndDownloadPilotMp4,
  type PilotMp4AspectRatio,
} from './pilot-browser-mp4-renderer';
import { PilotVoiceAndCapCutPack } from './pilot-voice-and-capcut-pack';

export interface FirstValueMp4AffiliateCardProps {
  readonly review: DurableFirstValueReview | null;
  readonly busy: boolean;
  readonly consentAccepted?: boolean;
  readonly defaultDestinationUrl?: string;
  readonly defaultCtaText?: string;
  readonly heygenConfigured: boolean;
  readonly affiliateLinks: readonly PilotAffiliateLinkSummary[];
  readonly mp4Exports: readonly PilotMp4ExportSummary[];
  readonly onCreateShortlink: (input: {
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
  }) => Promise<PilotAffiliateLinkSummary | null>;
  readonly onRecordBrowserMp4: (input: {
    readonly artifactId: string;
    readonly sha256Hex: string;
    readonly byteSize: number;
    readonly durationSec: number;
    readonly width: number;
    readonly height: number;
    readonly ctaText: string;
    readonly shortCode: string;
    readonly referralUrl: string;
  }) => Promise<boolean>;
  readonly onSaveHeyGenKey: (apiKey: string) => Promise<boolean>;
  readonly onClearHeyGenKey: () => Promise<boolean>;
  readonly onSubmitHeyGenMp4: (input: {
    readonly artifactId: string;
    readonly ctaText: string;
    readonly shortCode: string;
    readonly referralUrl: string;
  }) => Promise<boolean>;
  readonly onPollHeyGenMp4: (exportId: string) => Promise<PilotMp4ExportSummary | null | void>;
}

type AffiliateNetworkHint =
  | 'generic'
  | 'shopee'
  | 'tiktok_shop'
  | 'accesstrade'
  | 'clickbank'
  | 'amazon'
  | 'awin';

function ShortlinkStepSection({
  busy,
  consentOk,
  destinationUrl,
  ctaText,
  networkHint,
  disclosureTag,
  activeLink,
  copiedCode,
  onDestinationUrlChange,
  onCtaTextChange,
  onNetworkHintChange,
  onDisclosureTagChange,
  onCreateLink,
  onCopyShortUrl,
}: {
  readonly busy: boolean;
  readonly consentOk: boolean;
  readonly destinationUrl: string;
  readonly ctaText: string;
  readonly networkHint: AffiliateNetworkHint;
  readonly disclosureTag: '#QuảngCáo' | '#ad';
  readonly activeLink: PilotAffiliateLinkSummary | null;
  readonly copiedCode: string | null;
  readonly onDestinationUrlChange: (v: string) => void;
  readonly onCtaTextChange: (v: string) => void;
  readonly onNetworkHintChange: (v: AffiliateNetworkHint) => void;
  readonly onDisclosureTagChange: (v: '#QuảngCáo' | '#ad') => void;
  readonly onCreateLink: () => void;
  readonly onCopyShortUrl: (shortUrl: string, code: string) => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-foreground">
        {t('pilotShortlinkHeading')}
      </h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {t('pilotAffiliateDestLabel')}
          <input
            type="url"
            value={destinationUrl}
            placeholder="https://..."
            disabled={busy}
            onChange={(e) => onDestinationUrlChange(e.target.value)}
            className="rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs text-foreground"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {t('pilotCtaInputLabel')}
          <input
            type="text"
            maxLength={240}
            value={ctaText}
            placeholder={t('pilotCtaPlaceholder')}
            disabled={busy}
            onChange={(e) => onCtaTextChange(e.target.value)}
            className="rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {t('pilotNetworkLabel')}
          <select
            value={networkHint}
            disabled={busy}
            onChange={(e) => onNetworkHintChange(e.target.value as AffiliateNetworkHint)}
            className="rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground"
          >
            <option value="generic">Direct-Brand SaaS Partner (FirstPromoter / Rewardful / Tolt / PromoteKit / Direct — sub_id)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {t('pilotDisclosureLabel')}
          <select
            value={disclosureTag}
            disabled={busy}
            onChange={(e) => onDisclosureTagChange(e.target.value as '#QuảngCáo' | '#ad')}
            className="rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground"
          >
            <option value="#QuảngCáo">#QuảngCáo (VN)</option>
            <option value="#ad">#ad (Global/FTC)</option>
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!consentOk || busy || destinationUrl.trim().length < 10 || ctaText.trim().length < 3}
          onClick={onCreateLink}
          className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {t('pilotCreateShortlinkBtn')}
        </button>
      </div>

      {activeLink && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-background p-3 text-xs">
          <div className="space-y-0.5">
            <div className="font-mono font-semibold text-foreground">{activeLink.shortUrl}</div>
            <div className="text-muted-foreground">
              CTA: {activeLink.ctaText} • {activeLink.disclosureTag} •{' '}
              <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                {t('pilotVerifiedClicksLabel')}: {activeLink.verifiedClicks}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onCopyShortUrl(activeLink.shortUrl, activeLink.shortCode)}
            className="rounded-lg border border-border bg-muted px-3 py-1.5 text-xs font-medium text-foreground hover:opacity-90"
          >
            {copiedCode === activeLink.shortCode ? t('copiedBtn') : t('copyExportBtn')}
          </button>
        </div>
      )}
    </div>
  );
}

function HeyGenByokDrawer({
  heygenConfigured,
  consentOk,
  busy,
  heygenKeyInput,
  onHeygenKeyInputChange,
  onSaveHeyGenKey,
  onClearHeyGenKey,
}: {
  readonly heygenConfigured: boolean;
  readonly consentOk: boolean;
  readonly busy: boolean;
  readonly heygenKeyInput: string;
  readonly onHeygenKeyInputChange: (v: string) => void;
  readonly onSaveHeyGenKey: () => Promise<void>;
  readonly onClearHeyGenKey: () => Promise<boolean>;
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="mt-4 border-t border-border pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-muted-foreground">{t('pilotHeyGenOptionalLabel')}</span>
        {heygenConfigured ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onClearHeyGenKey()}
            className="text-xs font-medium text-destructive underline"
          >
            {t('pilotByokClearBtn')} (HeyGen)
          </button>
        ) : null}
      </div>
      {!heygenConfigured && (
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            type="password"
            autoComplete="off"
            value={heygenKeyInput}
            disabled={busy}
            placeholder={t('pilotHeyGenKeyPlaceholder')}
            onChange={(e) => onHeygenKeyInputChange(e.target.value)}
            className="min-w-[240px] flex-1 rounded-lg border border-input bg-background px-3 py-1.5 font-mono text-xs text-foreground"
          />
          <button
            type="button"
            disabled={!consentOk || busy || heygenKeyInput.trim().length < 16}
            onClick={() => void onSaveHeyGenKey()}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
          >
            {t('pilotSaveHeyGenBtn')}
          </button>
        </div>
      )}
    </div>
  );
}

function Mp4ExportReceiptsList({
  mp4Exports,
  busy,
  pollingExportId,
  pollFeedbackById,
  onPollHeyGen,
}: {
  readonly mp4Exports: readonly PilotMp4ExportSummary[];
  readonly busy: boolean;
  readonly pollingExportId: string | null;
  readonly pollFeedbackById: Record<string, string>;
  readonly onPollHeyGen: (exportId: string) => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="mt-4 space-y-2">
      <div className="text-xs font-semibold text-foreground">{t('pilotMp4ReceiptsTitle')}</div>
      {mp4Exports.slice(0, 5).map((item) => {
        const isPollingThis = pollingExportId === item.id;
        const pollNotice = pollFeedbackById[item.id];
        return (
          <div
            key={item.id}
            className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-foreground">
                {item.renderMode} • {item.status.toUpperCase()}
                {item.durationSec ? ` • ${item.durationSec}s` : ''}
                {item.byteSize ? ` • ${(item.byteSize / 1024).toFixed(1)} KB` : ''}
                {item.sha256Hex ? ` • sha256:${item.sha256Hex.slice(0, 12)}…` : ''}
              </div>
              <div className="flex items-center gap-2">
                {item.status === 'processing' && (
                  <button
                    type="button"
                    disabled={busy || isPollingThis}
                    onClick={() => onPollHeyGen(item.id)}
                    className="rounded border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                  >
                    {isPollingThis ? t('pilotPollHeyGenChecking') : t('pilotPollHeyGenBtn')}
                  </button>
                )}
                {item.providerVideoUrl && (
                  <a
                    href={item.providerVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                  >
                    {t('downloadExportBtn')} MP4
                  </a>
                )}
              </div>
            </div>
            {item.status === 'failed' && item.errorCode && (
              <div role="alert" className="text-xs text-destructive">
                <strong>{t('pilotHeyGenFailureReasonLabel')}:</strong> {item.errorCode}
              </div>
            )}
            {pollNotice && (
              <div role="status" aria-live="polite" className="text-xs text-muted-foreground">
                {pollNotice}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Mp4RenderControls({
  canRenderMp4,
  consentOk,
  busy,
  renderingMp4,
  aspectRatio,
  heygenConfigured,
  hasReview,
  onAspectRatioChange,
  onBrowserMp4Export,
  onHeyGenMp4Submit,
}: {
  readonly canRenderMp4: boolean;
  readonly consentOk: boolean;
  readonly busy: boolean;
  readonly renderingMp4: boolean;
  readonly aspectRatio: PilotMp4AspectRatio;
  readonly heygenConfigured: boolean;
  readonly hasReview: boolean;
  readonly onAspectRatioChange: (v: PilotMp4AspectRatio) => void;
  readonly onBrowserMp4Export: () => void;
  readonly onHeyGenMp4Submit: () => void;
}) {
  const t = useTranslations('firstValue');
  if (!canRenderMp4) {
    return (
      <p className="text-xs text-amber-600 dark:text-amber-400">{t('pilotMp4Prerequisite')}</p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        aria-label={t('pilotAspectRatioLabel')}
        data-testid="pilot-mp4-aspect-select"
        value={aspectRatio}
        disabled={!consentOk || busy || renderingMp4}
        onChange={(e) => onAspectRatioChange(e.target.value as PilotMp4AspectRatio)}
        className="rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground"
      >
        <option value="9:16">{t('pilotAspect9x16')}</option>
        <option value="16:9">{t('pilotAspect16x9')}</option>
      </select>
      <button
        type="button"
        data-testid="pilot-export-browser-mp4-btn"
        disabled={!consentOk || busy || renderingMp4}
        onClick={onBrowserMp4Export}
        className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {renderingMp4 ? t('loading') : t('pilotExportBrowserMp4Btn')}
      </button>
      {heygenConfigured && hasReview && (
        <button
          type="button"
          disabled={!consentOk || busy || renderingMp4}
          onClick={onHeyGenMp4Submit}
          className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
        >
          {t('pilotSubmitHeyGenMp4Btn')}
        </button>
      )}
    </div>
  );
}

function useMp4ExportHandlers(params: {
  readonly props: FirstValueMp4AffiliateCardProps;
  readonly isAccepted: boolean;
  readonly activeLink: PilotAffiliateLinkSummary | null;
  readonly canAutoCreateLink: boolean;
  readonly destinationUrl: string;
  readonly ctaText: string;
  readonly networkHint: AffiliateNetworkHint;
  readonly disclosureTag: '#QuảngCáo' | '#ad';
  readonly productImageUrls: readonly string[];
  readonly aspectRatio: PilotMp4AspectRatio;
  readonly setRenderingMp4: (v: boolean) => void;
  readonly setPollingExportId: (v: string | null) => void;
  readonly setPollFeedbackById: Dispatch<SetStateAction<Record<string, string>>>;
}) {
  const t = useTranslations('firstValue');
  const {
    props,
    isAccepted,
    activeLink,
    canAutoCreateLink,
    destinationUrl,
    ctaText,
    networkHint,
    disclosureTag,
    productImageUrls,
    aspectRatio,
    setRenderingMp4,
    setPollingExportId,
    setPollFeedbackById,
  } = params;

  async function ensureActiveLink(): Promise<PilotAffiliateLinkSummary | null> {
    if (activeLink) return activeLink;
    if (!canAutoCreateLink) return null;
    return props.onCreateShortlink({
      destinationUrl: destinationUrl.trim(),
      ctaText: ctaText.trim(),
      networkHint,
      disclosureTag,
    });
  }

  async function handleBrowserMp4Export() {
    if (!props.review || !isAccepted) return;
    setRenderingMp4(true);
    try {
      const resolvedLink = await ensureActiveLink();
      if (!resolvedLink) return;
      const encoded = await renderAndDownloadPilotMp4({
        artifactId: props.review.artifactId,
        script: props.review.script,
        ctaText: resolvedLink.ctaText,
        shortUrl: resolvedLink.shortUrl,
        disclosureTag: resolvedLink.disclosureTag,
        productImageUrls,
        aspectRatio,
      });
      await props.onRecordBrowserMp4({
        artifactId: props.review.artifactId,
        sha256Hex: encoded.sha256Hex,
        byteSize: encoded.byteSize,
        durationSec: encoded.durationSec,
        width: encoded.width,
        height: encoded.height,
        ctaText: resolvedLink.ctaText,
        shortCode: resolvedLink.shortCode,
        referralUrl: resolvedLink.shortUrl,
      });
    } finally {
      setRenderingMp4(false);
    }
  }

  async function handleHeyGenMp4Submit() {
    if (!props.review || !isAccepted) return;
    setRenderingMp4(true);
    try {
      const resolvedLink = await ensureActiveLink();
      if (!resolvedLink) return;
      await props.onSubmitHeyGenMp4({
        artifactId: props.review.artifactId,
        ctaText: resolvedLink.ctaText,
        shortCode: resolvedLink.shortCode,
        referralUrl: resolvedLink.shortUrl,
      });
    } finally {
      setRenderingMp4(false);
    }
  }

  async function handlePollHeyGen(exportId: string) {
    setPollingExportId(exportId);
    const formatCheckedTime = () =>
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    try {
      const result = await props.onPollHeyGenMp4(exportId);
      const checkedTime = formatCheckedTime();
      let message = t('pilotPollHeyGenStillProcessing', { time: checkedTime });
      if (result === null) {
        message = t('pilotPollHeyGenError', { time: checkedTime });
      } else if (result?.status === 'completed') {
        message = t('pilotPollHeyGenCompleted');
      } else if (result?.status === 'failed') {
        message = t('pilotPollHeyGenFailed');
      }
      setPollFeedbackById((prev) => ({ ...prev, [exportId]: message }));
    } catch {
      const checkedTime = formatCheckedTime();
      setPollFeedbackById((prev) => ({
        ...prev,
        [exportId]: t('pilotPollHeyGenError', { time: checkedTime }),
      }));
    } finally {
      setPollingExportId(null);
    }
  }

  return { handleBrowserMp4Export, handleHeyGenMp4Submit, handlePollHeyGen };
}

export function FirstValueMp4AffiliateCard(props: FirstValueMp4AffiliateCardProps) {
  const t = useTranslations('firstValue');
  const [destinationUrl, setDestinationUrl] = useState(props.defaultDestinationUrl ?? '');
  const [ctaText, setCtaText] = useState(props.defaultCtaText ?? '');
  const [networkHint, setNetworkHint] = useState<AffiliateNetworkHint>('generic');
  const [disclosureTag, setDisclosureTag] = useState<'#QuảngCáo' | '#ad'>('#QuảngCáo');
  const [heygenKeyInput, setHeygenKeyInput] = useState('');
  const [renderingMp4, setRenderingMp4] = useState(false);
  const [pollingExportId, setPollingExportId] = useState<string | null>(null);
  const [pollFeedbackById, setPollFeedbackById] = useState<Record<string, string>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<PilotMp4AspectRatio>(() =>
    (props.review?.durationSec ?? 0) >= 180 ? '16:9' : '9:16',
  );
  const [productImageUrls, setProductImageUrls] = useState<readonly string[]>([]);
  const productImageUrlsRef = useRef<readonly string[]>([]);

  useEffect(() => {
    setAspectRatio((props.review?.durationSec ?? 0) >= 180 ? '16:9' : '9:16');
  }, [props.review?.artifactId, props.review?.durationSec]);

  useEffect(() => {
    productImageUrlsRef.current = productImageUrls;
  }, [productImageUrls]);

  useEffect(() => {
    return () => {
      if (typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') return;
      for (const url of productImageUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  useEffect(() => {
    if (props.defaultDestinationUrl) {
      setDestinationUrl((prev) => (prev.trim() ? prev : props.defaultDestinationUrl ?? ''));
    }
  }, [props.defaultDestinationUrl]);

  useEffect(() => {
    if (props.defaultCtaText) {
      setCtaText((prev) => (prev.trim() ? prev : props.defaultCtaText ?? ''));
    }
  }, [props.defaultCtaText]);

  const activeLink =
    (props.review
      ? props.affiliateLinks.find((l) => l.artifactId === props.review?.artifactId)
      : undefined) ??
    props.affiliateLinks[0] ??
    null;
  const consentOk = props.consentAccepted ?? true;
  const isAccepted = props.review?.reviewState === 'accepted';
  const canAutoCreateLink = destinationUrl.trim().length >= 10 && ctaText.trim().length >= 3;
  const canRenderMp4 = Boolean(isAccepted && (activeLink || canAutoCreateLink));

  const { handleBrowserMp4Export, handleHeyGenMp4Submit, handlePollHeyGen } = useMp4ExportHandlers({
    props,
    isAccepted,
    activeLink,
    canAutoCreateLink,
    destinationUrl,
    ctaText,
    networkHint,
    disclosureTag,
    productImageUrls,
    aspectRatio,
    setRenderingMp4,
    setPollingExportId,
    setPollFeedbackById,
  });

  async function handleCreateLink() {
    if (!destinationUrl.trim() || !ctaText.trim()) return;
    await props.onCreateShortlink({
      destinationUrl: destinationUrl.trim(),
      ctaText: ctaText.trim(),
      networkHint,
      disclosureTag,
    });
  }

  async function copyShortUrl(shortUrl: string, code: string) {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // Ignore clipboard failure in restricted iframe/browser contexts
    }
  }

  return (
    <section
      id="pilot-mp4-affiliate"
      className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5"
    >
      <div>
        <h2 className="text-base font-semibold text-foreground">{t('pilotMp4Title')}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{t('pilotMp4Subtitle')}</p>
      </div>

      {/* Step A: CTA & Affiliate Shortlink */}
      <ShortlinkStepSection
        busy={props.busy}
        consentOk={consentOk}
        destinationUrl={destinationUrl}
        ctaText={ctaText}
        networkHint={networkHint}
        disclosureTag={disclosureTag}
        activeLink={activeLink}
        copiedCode={copiedCode}
        onDestinationUrlChange={setDestinationUrl}
        onCtaTextChange={setCtaText}
        onNetworkHintChange={setNetworkHint}
        onDisclosureTagChange={setDisclosureTag}
        onCreateLink={() => void handleCreateLink()}
        onCopyShortUrl={(shortUrl, code) => void copyShortUrl(shortUrl, code)}
      />

      {/* Step B: 1-Key Browser MP4 Export + Optional HeyGen BYOK */}
      <div className="rounded-lg border border-border bg-muted/40 p-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-foreground">
          {t('pilotRenderMp4Heading')}
        </h3>
        <Mp4RenderControls
          canRenderMp4={canRenderMp4}
          consentOk={consentOk}
          busy={props.busy}
          renderingMp4={renderingMp4}
          aspectRatio={aspectRatio}
          heygenConfigured={props.heygenConfigured}
          hasReview={Boolean(props.review)}
          onAspectRatioChange={setAspectRatio}
          onBrowserMp4Export={() => void handleBrowserMp4Export()}
          onHeyGenMp4Submit={() => void handleHeyGenMp4Submit()}
        />

        {props.review && isAccepted && (
          <div className="mt-4">
            <PilotVoiceAndCapCutPack
              orgId={props.review.orgId}
              artifactId={props.review.artifactId}
              script={props.review.script}
              ctaText={activeLink?.ctaText ?? ctaText}
              shortUrl={activeLink?.shortUrl ?? destinationUrl}
              disclosureTag={activeLink?.disclosureTag ?? disclosureTag}
              busy={props.busy || renderingMp4}
              productImageUrls={productImageUrls}
              onProductImagesChange={setProductImageUrls}
            />
          </div>
        )}

        <HeyGenByokDrawer
          heygenConfigured={props.heygenConfigured}
          consentOk={consentOk}
          busy={props.busy}
          heygenKeyInput={heygenKeyInput}
          onHeygenKeyInputChange={setHeygenKeyInput}
          onSaveHeyGenKey={async () => {
            const ok = await props.onSaveHeyGenKey(heygenKeyInput.trim());
            if (ok) setHeygenKeyInput('');
          }}
          onClearHeyGenKey={props.onClearHeyGenKey}
        />

        {props.mp4Exports.length > 0 && (
          <Mp4ExportReceiptsList
            mp4Exports={props.mp4Exports}
            busy={props.busy}
            pollingExportId={pollingExportId}
            pollFeedbackById={pollFeedbackById}
            onPollHeyGen={(exportId) => void handlePollHeyGen(exportId)}
          />
        )}
      </div>
    </section>
  );
}
