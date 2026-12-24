'use client';

/**
 * Step 6 of Customer Pilot Validation:
 * Manual Publish Copy Pack + Honest Real Affiliate Reconciliation Ledger.
 *
 * Strictly separates `SERVER_VERIFIED_CLICK` (edge `/api/r/[code]` 302 counter)
 * from `CUSTOMER_SELF_REPORTED` post URLs, views, conversions, and commissions.
 * Never auto-publishes and never fabricates conversions or commissions.
 *
 * @module components/first-value/first-value-manual-publish-card
 */

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { DurableFirstValueReview } from '@/tree/first-value/first-value-review-repo';
import type {
  PilotAffiliateLinkSummary,
  PilotManualPublishSummary,
  PilotMp4ExportSummary,
} from '@/seed/pilot/pilot-access-policy';
import { PilotDistributionHub } from './pilot-distribution-hub';

export interface FirstValueManualPublishCardProps {
  readonly review: DurableFirstValueReview | null;
  readonly busy: boolean;
  readonly consentAccepted?: boolean;
  readonly affiliateLinks: readonly PilotAffiliateLinkSummary[];
  readonly mp4Exports: readonly PilotMp4ExportSummary[];
  readonly manualPublishes: readonly PilotManualPublishSummary[];
  readonly onRecordManualPublish: (input: {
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
  }) => Promise<boolean>;
}

type PublishPlatform = 'tiktok' | 'youtube_shorts' | 'instagram_reels' | 'facebook_reels' | 'other';
type CommissionCurrency = 'VND' | 'USD' | 'USDT';

function buildReadyCaptionPack(
  review: DurableFirstValueReview | null,
  activeLink: PilotAffiliateLinkSummary | null,
): string | null {
  if (!review || !activeLink) return null;
  return [
    review.script.title,
    '',
    review.script.scenes[0]?.narration ?? '',
    '',
    `👉 ${activeLink.ctaText}`,
    `🔗 ${activeLink.shortUrl}`,
    '',
    `${activeLink.disclosureTag} #SophiaAIFactory`,
  ].join('\n');
}

function ManualPublishFormFields({
  busy,
  platform,
  publishedPostUrl,
  reportedViews,
  reportedConversions,
  reportedCommissionAmount,
  reportedCommissionCurrency,
  evidenceNote,
  onPlatformChange,
  onPostUrlChange,
  onViewsChange,
  onConversionsChange,
  onCommissionAmountChange,
  onCommissionCurrencyChange,
  onEvidenceNoteChange,
}: {
  readonly busy: boolean;
  readonly platform: PublishPlatform;
  readonly publishedPostUrl: string;
  readonly reportedViews: string;
  readonly reportedConversions: string;
  readonly reportedCommissionAmount: string;
  readonly reportedCommissionCurrency: CommissionCurrency;
  readonly evidenceNote: string;
  readonly onPlatformChange: (v: PublishPlatform) => void;
  readonly onPostUrlChange: (v: string) => void;
  readonly onViewsChange: (v: string) => void;
  readonly onConversionsChange: (v: string) => void;
  readonly onCommissionAmountChange: (v: string) => void;
  readonly onCommissionCurrencyChange: (v: CommissionCurrency) => void;
  readonly onEvidenceNoteChange: (v: string) => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        {t('pilotPlatformLabel')}
        <select
          value={platform}
          disabled={busy}
          onChange={(e) => onPlatformChange(e.target.value as PublishPlatform)}
          className="rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground"
        >
          <option value="tiktok">TikTok</option>
          <option value="youtube_shorts">YouTube Shorts</option>
          <option value="instagram_reels">Instagram Reels</option>
          <option value="facebook_reels">Facebook Reels</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        {t('pilotPostUrlLabel')}
        <input
          type="url"
          value={publishedPostUrl}
          disabled={busy}
          placeholder="https://www.tiktok.com/@.../video/..."
          onChange={(e) => onPostUrlChange(e.target.value)}
          className="rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs text-foreground"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        {t('pilotReportedViewsLabel')}
        <input
          type="number"
          min={0}
          value={reportedViews}
          disabled={busy}
          placeholder="0"
          onChange={(e) => onViewsChange(e.target.value)}
          className="rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs text-foreground"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        {t('pilotReportedConversionsLabel')}
        <input
          type="number"
          min={0}
          value={reportedConversions}
          disabled={busy}
          placeholder={t('pilotLeaveBlankIfNone')}
          onChange={(e) => onConversionsChange(e.target.value)}
          className="rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs text-foreground"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        {t('pilotReportedCommissionLabel')}
        <div className="flex gap-2">
          <input
            type="number"
            min={0}
            step="any"
            value={reportedCommissionAmount}
            disabled={busy}
            placeholder={t('pilotLeaveBlankIfNone')}
            onChange={(e) => onCommissionAmountChange(e.target.value)}
            className="flex-1 rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs text-foreground"
          />
          <select
            value={reportedCommissionCurrency}
            disabled={busy}
            onChange={(e) => onCommissionCurrencyChange(e.target.value as CommissionCurrency)}
            className="rounded-lg border border-input bg-background px-2 py-2 font-mono text-xs text-foreground"
          >
            <option value="VND">VND</option>
            <option value="USD">USD</option>
            <option value="USDT">USDT</option>
          </select>
        </div>
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        {t('pilotEvidenceNoteLabel')}
        <input
          type="text"
          maxLength={1000}
          value={evidenceNote}
          disabled={busy}
          placeholder={t('pilotEvidenceNotePlaceholder')}
          onChange={(e) => onEvidenceNoteChange(e.target.value)}
          className="rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground"
        />
      </label>
    </div>
  );
}

function ManualPublishHistoryList({
  manualPublishes,
}: {
  readonly manualPublishes: readonly PilotManualPublishSummary[];
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="space-y-2 border-t border-border pt-3">
      <div className="text-xs font-semibold text-foreground">
        {t('pilotManualPublishHistoryTitle')}
      </div>
      {manualPublishes.slice(0, 5).map((entry) => (
        <div
          key={entry.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 p-2.5 text-xs"
        >
          <div className="space-y-0.5">
            <a
              href={entry.publishedPostUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono font-medium text-primary underline"
            >
              [{entry.platform}] {entry.publishedPostUrl.slice(0, 64)}
            </a>
            <div className="font-mono text-muted-foreground">
              {entry.provenance}
              {entry.reportedViews != null ? ` • views:${entry.reportedViews}` : ''}
              {entry.reportedConversions != null
                ? ` • conversions:${entry.reportedConversions}`
                : ''}
              {entry.reportedCommissionAmount != null
                ? ` • commission:${entry.reportedCommissionAmount} ${entry.reportedCommissionCurrency ?? ''}`
                : ''}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function FirstValueManualPublishCard(props: FirstValueManualPublishCardProps) {
  const t = useTranslations('firstValue');
  const [platform, setPlatform] = useState<PublishPlatform>('tiktok');
  const [publishedPostUrl, setPublishedPostUrl] = useState('');
  const [reportedViews, setReportedViews] = useState('');
  const [reportedConversions, setReportedConversions] = useState('');
  const [reportedCommissionAmount, setReportedCommissionAmount] = useState('');
  const [reportedCommissionCurrency, setReportedCommissionCurrency] =
    useState<CommissionCurrency>('VND');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [copiedPack, setCopiedPack] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const activeLink =
    (props.review
      ? props.affiliateLinks.find((l) => l.artifactId === props.review?.artifactId)
      : undefined) ??
    props.affiliateLinks[0] ??
    null;
  const latestMp4 =
    (props.review
      ? props.mp4Exports.find(
          (m) => m.artifactId === props.review?.artifactId && m.status === 'completed',
        )
      : undefined) ??
    props.mp4Exports.find((m) => m.status === 'completed') ??
    null;

  const readyCaptionPack = buildReadyCaptionPack(props.review, activeLink);

  async function handleCopyPack() {
    if (!readyCaptionPack || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(readyCaptionPack);
      setCopiedPack(true);
      setTimeout(() => setCopiedPack(false), 2000);
    } catch {
      // Ignore restricted clipboard contexts
    }
  }

  async function handleSubmit() {
    if (!publishedPostUrl.trim()) return;
    setSavedSuccess(false);
    const viewsNum = reportedViews.trim() !== '' ? Number.parseInt(reportedViews, 10) : null;
    const convNum =
      reportedConversions.trim() !== '' ? Number.parseInt(reportedConversions, 10) : null;
    const commNum =
      reportedCommissionAmount.trim() !== '' ? Number.parseFloat(reportedCommissionAmount) : null;

    const ok = await props.onRecordManualPublish({
      artifactId: props.review?.artifactId ?? null,
      mp4ExportId: latestMp4?.id ?? null,
      linkId: activeLink?.id ?? null,
      platform,
      publishedPostUrl: publishedPostUrl.trim(),
      reportedViews: viewsNum !== null && Number.isFinite(viewsNum) ? viewsNum : null,
      reportedConversions: convNum !== null && Number.isFinite(convNum) ? convNum : null,
      reportedCommissionAmount: commNum !== null && Number.isFinite(commNum) ? commNum : null,
      reportedCommissionCurrency:
        commNum !== null && Number.isFinite(commNum) ? reportedCommissionCurrency : null,
      evidenceNote: evidenceNote.trim() || null,
    });
    if (ok) {
      setPublishedPostUrl('');
      setReportedViews('');
      setReportedConversions('');
      setReportedCommissionAmount('');
      setEvidenceNote('');
      setSavedSuccess(true);
    }
  }

  const totalServerClicks = props.affiliateLinks.reduce(
    (sum, item) => sum + item.verifiedClicks,
    0,
  );

  return (
    <section
      id="pilot-manual-publish"
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">{t('pilotPublishTitle')}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{t('pilotPublishSubtitle')}</p>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          SERVER_VERIFIED_CLICK: {totalServerClicks}
        </span>
      </div>

      {props.review && activeLink && (
        <PilotDistributionHub
          script={props.review.script}
          ctaText={activeLink.ctaText}
          shortUrl={activeLink.shortUrl}
          disclosureTag={activeLink.disclosureTag}
        />
      )}

      {readyCaptionPack && (
        <div className="rounded-lg border border-border bg-muted/40 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">
              {t('pilotCaptionPackLabel')}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyPack()}
              className="rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
            >
              {copiedPack ? t('copiedBtn') : t('pilotCopyCaptionPackBtn')}
            </button>
          </div>
          <pre className="max-h-36 overflow-auto whitespace-pre-wrap rounded border border-border bg-background p-2.5 font-mono text-xs text-foreground">
            {readyCaptionPack}
          </pre>
        </div>
      )}

      <ManualPublishFormFields
        busy={props.busy}
        platform={platform}
        publishedPostUrl={publishedPostUrl}
        reportedViews={reportedViews}
        reportedConversions={reportedConversions}
        reportedCommissionAmount={reportedCommissionAmount}
        reportedCommissionCurrency={reportedCommissionCurrency}
        evidenceNote={evidenceNote}
        onPlatformChange={setPlatform}
        onPostUrlChange={setPublishedPostUrl}
        onViewsChange={setReportedViews}
        onConversionsChange={setReportedConversions}
        onCommissionAmountChange={setReportedCommissionAmount}
        onCommissionCurrencyChange={setReportedCommissionCurrency}
        onEvidenceNoteChange={setEvidenceNote}
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!(props.consentAccepted ?? true) || props.busy || publishedPostUrl.trim().length < 12}
          onClick={() => void handleSubmit()}
          className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {t('pilotSaveManualPublishBtn')}
        </button>
        {savedSuccess && (
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {t('pilotManualPublishSavedNotice')}
          </span>
        )}
      </div>

      {props.manualPublishes.length > 0 && (
        <ManualPublishHistoryList manualPublishes={props.manualPublishes} />
      )}
    </section>
  );
}
