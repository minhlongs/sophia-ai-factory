'use client';

/**
 * Step 5 — Content Factory Workspace (`#content-factory`).
 *
 * Displays & allows editing of the full Affiliate Campaign Pack:
 * - Audience analysis, Value proposition, Content angles
 * - Hook, Call to action, Short-form scenes
 * - Social post, Affiliate disclosure, and locked Verified Referral URL
 * Supports Save Campaign Draft, Approve Content, and Manual Publish Bundle Export (Markdown / JSON / Copy / Download).
 *
 * @module components/first-value/affiliate-studio/affiliate-content-workspace-card
 */

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { AffiliateCampaignPack } from '@/seed/ai/affiliate-campaign-prompt';
import type { PilotAffiliateCampaignRecord } from '@/tree/first-value/pilot-affiliate-studio-repo';

export interface AffiliateContentWorkspaceCardProps {
  readonly campaign: PilotAffiliateCampaignRecord | null;
  readonly exportPayload: string | null;
  readonly busy: boolean;
  readonly onSaveEdit: (pack: AffiliateCampaignPack) => Promise<boolean>;
  readonly onApprove: () => Promise<boolean>;
  readonly onExport: (format: 'markdown' | 'json') => Promise<void>;
  readonly onGoToStudio?: () => void;
}

function downloadExportBundle(
  exportPayload: string,
  campaignId: string,
  exportFmt: 'markdown' | 'json',
): void {
  if (typeof document === 'undefined') return;
  const ext = exportFmt === 'json' ? 'json' : 'md';
  const mime = exportFmt === 'json' ? 'application/json' : 'text/markdown';
  const blob = new Blob([exportPayload], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sophia-affiliate-campaign-${campaignId}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function CampaignPackEditor({
  draft,
  busy,
  onChange,
  onSave,
  onCancel,
}: {
  readonly draft: AffiliateCampaignPack;
  readonly busy: boolean;
  readonly onChange: (next: AffiliateCampaignPack) => void;
  readonly onSave: () => void;
  readonly onCancel: () => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="flex flex-col gap-3 text-xs">
      <label className="flex flex-col gap-1 text-muted-foreground">
        {t('affCampaignTitleLabel')}
        <input
          type="text"
          value={draft.campaignTitle}
          onChange={(e) => onChange({ ...draft, campaignTitle: e.target.value })}
          className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
        />
      </label>
      <label className="flex flex-col gap-1 text-muted-foreground">
        {t('affHookLabel')}
        <input
          type="text"
          value={draft.hook}
          onChange={(e) => onChange({ ...draft, hook: e.target.value })}
          className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
        />
      </label>
      <label className="flex flex-col gap-1 text-muted-foreground">
        {t('affCtaLabel')}
        <input
          type="text"
          value={draft.callToAction}
          onChange={(e) => onChange({ ...draft, callToAction: e.target.value })}
          className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
        />
      </label>
      <label className="flex flex-col gap-1 text-muted-foreground">
        {t('affSocialPostLabel')}
        <textarea
          rows={4}
          value={draft.socialPost}
          onChange={(e) => onChange({ ...draft, socialPost: e.target.value })}
          className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
        />
      </label>
      {draft.shortFormScript.scenes.map((scene, idx) => (
        <div key={scene.scene_number} className="rounded-lg border border-border bg-muted/20 p-3">
          <div className="mb-1 font-mono font-semibold text-primary">
            {t('sceneHeading')} {scene.scene_number} ({scene.duration_estimate}s)
          </div>
          <textarea
            rows={2}
            value={scene.narration}
            onChange={(e) => {
              const nextScenes = draft.shortFormScript.scenes.map((s, i) =>
                i === idx ? { ...s, narration: e.target.value } : s,
              );
              onChange({
                ...draft,
                shortFormScript: { ...draft.shortFormScript, scenes: nextScenes },
              });
            }}
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
          />
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onSave}
          className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
        >
          {busy ? t('loading') : t('saveEditsBtn')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-foreground"
        >
          {t('cancelEditBtn')}
        </button>
      </div>
    </div>
  );
}

function CampaignPackPreview({ pack }: { readonly pack: AffiliateCampaignPack }) {
  const t = useTranslations('firstValue');
  return (
    <div className="flex flex-col gap-3 text-xs">
      <div className="rounded-lg border border-border bg-muted/30 p-3">
        <div className="text-sm font-semibold text-foreground">{pack.campaignTitle}</div>
        <div className="mt-1 font-mono text-primary">{pack.referralUrl}</div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-background p-3">
          <strong className="text-foreground">{t('affAudienceAnalysisLabel')}:</strong>
          <p className="mt-1 text-muted-foreground">{pack.audienceAnalysis}</p>
        </div>
        <div className="rounded-lg border border-border bg-background p-3">
          <strong className="text-foreground">{t('affValuePropLabel')}:</strong>
          <p className="mt-1 text-muted-foreground">{pack.valueProposition}</p>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-background p-3">
        <strong className="text-foreground">{t('affAnglesLabel')}:</strong>
        <ul className="mt-1 list-disc pl-5 text-muted-foreground">
          {pack.contentAngles.map((angle, i) => (
            <li key={i}>{angle}</li>
          ))}
        </ul>
      </div>

      <div className="rounded-lg border border-border bg-background p-3">
        <div>
          <strong className="text-foreground">{t('affHookLabel')}:</strong> {pack.hook}
        </div>
        <div className="mt-1">
          <strong className="text-foreground">{t('affCtaLabel')}:</strong> {pack.callToAction}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {pack.shortFormScript.scenes.map((scene) => (
          <div key={scene.scene_number} className="rounded-lg border border-border bg-background p-3">
            <div className="font-mono font-semibold text-primary">
              {t('sceneHeading')} {scene.scene_number}
              {scene.title ? `: ${scene.title}` : ''} ({scene.duration_estimate}s)
            </div>
            <p className="mt-1 text-muted-foreground">
              <strong className="text-foreground">{t('visualLabel')}:</strong>{' '}
              {scene.visual_description}
            </p>
            <p className="mt-1 text-sm text-foreground">
              <strong>{t('narrationLabel')}:</strong> {scene.narration}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-background p-3">
        <strong className="text-foreground">{t('affSocialPostLabel')}:</strong>
        <pre className="mt-1 whitespace-pre-wrap font-sans text-foreground">{pack.socialPost}</pre>
      </div>

      <div className="rounded-lg border border-amber-500/40 bg-muted/40 p-3">
        <strong className="text-foreground">{t('affDisclosureLabel')}:</strong>
        <p className="mt-1 text-muted-foreground">{pack.affiliateDisclosure}</p>
      </div>
    </div>
  );
}

function WorkspaceFooterActions({
  isApproved,
  busy,
  editing,
  approveFailed,
  exportPayload,
  copied,
  onApproveClick,
  onTriggerExport,
  onGoToStudio,
  onCopyBundle,
  onDownloadBundle,
}: {
  readonly isApproved: boolean;
  readonly busy: boolean;
  readonly editing: boolean;
  readonly approveFailed: boolean;
  readonly exportPayload: string | null;
  readonly copied: boolean;
  readonly onApproveClick: () => void;
  readonly onTriggerExport: (fmt: 'markdown' | 'json') => void;
  readonly onGoToStudio?: () => void;
  readonly onCopyBundle: () => void;
  readonly onDownloadBundle: () => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
      {!isApproved ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || editing}
            onClick={onApproveClick}
            className="min-h-[44px] rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {busy ? '...' : t('affApproveCampaignBtn')}
          </button>
          {approveFailed ? (
            <span role="alert" className="text-xs font-medium text-destructive">
              {t('affApproveCampaignBtn')} — Error (check top banner or reload)
            </span>
          ) : null}
        </div>
      ) : (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => onTriggerExport('markdown')}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            {t('exportMarkdownBtn')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onTriggerExport('json')}
            className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground"
          >
            {t('exportJsonBtn')}
          </button>
          <a
            href="#pilot-mp4-affiliate"
            data-testid="next-step-create-mp4-link"
            onClick={() => onGoToStudio?.()}
            className="rounded-lg border border-amber-500/60 bg-amber-500/15 px-4 py-2 text-sm font-semibold text-amber-600 transition hover:bg-amber-500/25 dark:text-amber-400"
          >
            {t('nextStepCreateMp4Btn')}
          </a>
          {exportPayload && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={onCopyBundle}
                className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground"
              >
                {copied ? t('copiedBtn') : t('copyExportBtn')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onDownloadBundle}
                className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground"
              >
                {t('downloadExportBtn')}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function AffiliateContentWorkspaceCard({
  campaign,
  exportPayload,
  busy,
  onSaveEdit,
  onApprove,
  onExport,
  onGoToStudio,
}: AffiliateContentWorkspaceCardProps) {
  const t = useTranslations('firstValue');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AffiliateCampaignPack | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportFmt, setExportFmt] = useState<'markdown' | 'json'>('markdown');
  const [approveFailed, setApproveFailed] = useState(false);

  const campaignId = campaign?.id ?? null;
  const prevCampaignIdRef = useRef<string | null>(campaignId);
  useEffect(() => {
    const prevId = prevCampaignIdRef.current;
    prevCampaignIdRef.current = campaignId;
    if (prevId !== null && prevId !== campaignId) {
      setEditing(false);
      setDraft(null);
      setSavedNotice(false);
      setCopied(false);
      setApproveFailed(false);
    }
  }, [campaignId]);

  async function handleApproveClick() {
    setApproveFailed(false);
    const ok = await onApprove();
    if (!ok) {
      setApproveFailed(true);
    }
  }

  if (!campaign) {
    return (
      <section id="content-factory" className="rounded-xl border border-border bg-card p-5 text-xs text-muted-foreground">
        <h2 className="mb-1 text-base font-semibold text-foreground">{t('affWorkspaceTitle')}</h2>
        <p>{t('affWorkspaceEmpty')}</p>
      </section>
    );
  }

  const isApproved = campaign.reviewState === 'approved';
  const pack = campaign.pack;

  function beginEdit() {
    setSavedNotice(false);
    setDraft({
      ...pack,
      contentAngles: [...pack.contentAngles],
      shortFormScript: {
        ...pack.shortFormScript,
        scenes: pack.shortFormScript.scenes.map((s) => ({ ...s })),
      },
    });
    setEditing(true);
  }

  async function saveDraft() {
    if (!draft) return;
    const ok = await onSaveEdit(draft);
    if (ok) {
      setEditing(false);
      setDraft(null);
      setSavedNotice(true);
    }
  }

  async function triggerExport(fmt: 'markdown' | 'json') {
    setExportFmt(fmt);
    await onExport(fmt);
  }

  async function copyBundle() {
    if (!exportPayload || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(exportPayload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <section id="content-factory" className="rounded-xl border border-border bg-card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">{t('affWorkspaceTitle')}</h2>
          <p className="font-mono text-xs text-muted-foreground">
            v{campaign.version} · {campaign.reviewState} · {campaign.provenanceLabel}
          </p>
        </div>
        {!isApproved && !editing && (
          <button
            type="button"
            disabled={busy}
            onClick={beginEdit}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
          >
            {t('editScriptBtn')}
          </button>
        )}
      </div>

      {savedNotice && !editing && (
        <p className="mb-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          {t('draftSavedNotice')}
        </p>
      )}

      {editing && draft ? (
        <CampaignPackEditor
          draft={draft}
          busy={busy}
          onChange={setDraft}
          onSave={() => void saveDraft()}
          onCancel={() => {
            setEditing(false);
            setDraft(null);
          }}
        />
      ) : (
        <CampaignPackPreview pack={pack} />
      )}

      <WorkspaceFooterActions
        isApproved={isApproved}
        busy={busy}
        editing={editing}
        approveFailed={approveFailed}
        exportPayload={exportPayload}
        copied={copied}
        onApproveClick={() => void handleApproveClick()}
        onTriggerExport={(fmt) => void triggerExport(fmt)}
        onGoToStudio={onGoToStudio}
        onCopyBundle={() => void copyBundle()}
        onDownloadBundle={() => {
          if (exportPayload) downloadExportBundle(exportPayload, campaign.id, exportFmt);
        }}
      />

      {exportPayload && (
        <pre className="mt-3 max-h-72 overflow-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-xs text-foreground">
          {exportPayload}
        </pre>
      )}
    </section>
  );
}
