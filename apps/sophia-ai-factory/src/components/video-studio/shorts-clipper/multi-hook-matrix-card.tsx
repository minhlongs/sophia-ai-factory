/**
 * Right/Bottom Card: Multi-Hook 3-in-1 Batch Matrix Planner (`Xia-3`).
 * Renders 3 distinct 0.0s-2.8s hooks sharing 1 16s Product Proof B-Roll body,
 * with cent-accurate BYOK FAL_KEY cost economics (NO_FAKE_REVENUE = TRUE).
 *
 * @module components/video-studio/shorts-clipper/multi-hook-matrix-card
 */

'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Layers, Loader2, Rocket, ShieldAlert } from 'lucide-react';
import {
  dispatchNicheWaterfallPackAction,
  type DispatchedWaterfallSlotItem,
} from '@/forest/actions/niche-waterfall-pack-actions';
import {
  buildMultiHookBatchPlan,
  type MultiHookLayoutMode,
  type MultiHookVariantPlan,
} from '@/tree/video/batch-matrix';
import { SHORTS_CLIPPER_COPY, type ShortsClipperCopy } from './shorts-clipper-copy';

export interface MultiHookMatrixCardProps {
  locale: 'vi' | 'en';
}

function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

interface HookVariantCardProps {
  variant: MultiHookVariantPlan;
  copy: ShortsClipperCopy['matrix'];
  copiedKey: string | null;
  onCopy: (key: string, text: string) => void;
}

function HookVariantCard({ variant, copy, copiedKey, onCopy }: HookVariantCardProps) {
  const scriptKey = `script-${variant.angleId}`;
  const subIdKey = `subid-${variant.angleId}`;

  return (
    <article
      data-testid={`hook-card-${variant.shortTag.toLowerCase()}`}
      className="rounded-xl border border-border bg-background/60 p-3.5 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-primary/15 px-2 py-0.5 font-mono text-xs font-bold text-primary">
            {variant.shortTag}
          </span>
          <h3 className="text-xs font-bold text-foreground leading-relaxed">{variant.label}</h3>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">
          {variant.hookWindowSec.start.toFixed(1)}s–{variant.hookWindowSec.end.toFixed(1)}s
        </span>
      </div>

      <p className="text-sm text-foreground leading-relaxed">{variant.openingScript}</p>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="rounded-md border border-border bg-muted/50 px-2 py-1 font-mono text-[11px] text-foreground">
          sub_id={variant.subId}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCopy(scriptKey, variant.fullScriptWithBodyCue)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
          >
            {copiedKey === scriptKey ? (
              <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedKey === scriptKey ? copy.copiedScript : copy.copyScript}
          </button>
          <button
            type="button"
            onClick={() => onCopy(subIdKey, variant.subId)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
          >
            {copiedKey === subIdKey ? (
              <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedKey === subIdKey ? copy.copiedSubId : copy.copySubId}
          </button>
        </div>
      </div>
    </article>
  );
}

interface MatrixInputsGridProps {
  copy: ShortsClipperCopy['matrix'];
  productName: string;
  painPoint: string;
  proofMetric: string;
  replacedTool: string;
  vanityCoupon: string;
  baseSubId: string;
  onProductName: (v: string) => void;
  onPainPoint: (v: string) => void;
  onProofMetric: (v: string) => void;
  onReplacedTool: (v: string) => void;
  onVanityCoupon: (v: string) => void;
  onBaseSubId: (v: string) => void;
}

function MatrixInputsGrid(props: MatrixInputsGridProps) {
  const { copy } = props;
  const inputCls =
    'min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary';
  const monoInputCls =
    'min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary';

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="space-y-1">
        <label htmlFor="matrix-product" className="block text-xs font-semibold text-foreground">
          {copy.productLabel}
        </label>
        <input
          id="matrix-product"
          type="text"
          value={props.productName}
          onChange={(e) => props.onProductName(e.target.value)}
          className={inputCls}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="matrix-proof" className="block text-xs font-semibold text-foreground">
          {copy.proofLabel}
        </label>
        <input
          id="matrix-proof"
          type="text"
          value={props.proofMetric}
          onChange={(e) => props.onProofMetric(e.target.value)}
          className={inputCls}
        />
      </div>

      <div className="space-y-1 sm:col-span-2">
        <label htmlFor="matrix-pain" className="block text-xs font-semibold text-foreground">
          {copy.painLabel}
        </label>
        <input
          id="matrix-pain"
          type="text"
          value={props.painPoint}
          onChange={(e) => props.onPainPoint(e.target.value)}
          className={inputCls}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="matrix-replaced" className="block text-xs font-semibold text-foreground">
          {copy.replacedToolLabel}
        </label>
        <input
          id="matrix-replaced"
          type="text"
          value={props.replacedTool}
          onChange={(e) => props.onReplacedTool(e.target.value)}
          className={inputCls}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label htmlFor="matrix-coupon" className="block text-xs font-semibold text-foreground">
            {copy.couponLabel}
          </label>
          <input
            id="matrix-coupon"
            type="text"
            value={props.vanityCoupon}
            onChange={(e) => props.onVanityCoupon(e.target.value)}
            className={monoInputCls}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="matrix-subid" className="block text-xs font-semibold text-foreground">
            {copy.subIdLabel}
          </label>
          <input
            id="matrix-subid"
            type="text"
            value={props.baseSubId}
            onChange={(e) => props.onBaseSubId(e.target.value)}
            className={monoInputCls}
          />
        </div>
      </div>
    </div>
  );
}

interface WaterfallLauncherSectionProps {
  copy: ShortsClipperCopy['matrix'];
  productUrl: string;
  affiliateCode: string;
  isLaunching: boolean;
  launchError: string | null;
  launchedItems: readonly DispatchedWaterfallSlotItem[] | null;
  onProductUrl: (v: string) => void;
  onAffiliateCode: (v: string) => void;
  onLaunch: () => void;
}

function WaterfallLauncherSection({
  copy,
  productUrl,
  affiliateCode,
  isLaunching,
  launchError,
  launchedItems,
  onProductUrl,
  onAffiliateCode,
  onLaunch,
}: WaterfallLauncherSectionProps) {
  const inputCls =
    'min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary';
  const monoInputCls =
    'min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary';

  return (
    <div
      data-testid="matrix-waterfall-launcher"
      className="rounded-xl border border-primary/35 bg-primary/5 p-4 space-y-3"
    >
      <div className="space-y-1">
        <h3 className="text-xs font-bold text-foreground">{copy.waterfallLauncherTitle}</h3>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {copy.waterfallLauncherSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="matrix-waterfall-product-url"
            className="block text-xs font-semibold text-foreground"
          >
            {copy.productUrlLabel}
          </label>
          <input
            id="matrix-waterfall-product-url"
            type="url"
            placeholder={copy.productUrlPlaceholder}
            value={productUrl}
            onChange={(e) => onProductUrl(e.target.value)}
            className={inputCls}
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="matrix-waterfall-affiliate-code"
            className="block text-xs font-semibold text-foreground"
          >
            {copy.affiliateCodeLabel}
          </label>
          <input
            id="matrix-waterfall-affiliate-code"
            type="text"
            placeholder={copy.affiliateCodePlaceholder}
            value={affiliateCode}
            onChange={(e) => onAffiliateCode(e.target.value)}
            className={monoInputCls}
          />
        </div>
      </div>

      <button
        type="button"
        disabled={isLaunching}
        onClick={onLaunch}
        data-testid="matrix-waterfall-launch-btn"
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity"
      >
        {isLaunching ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Rocket className="h-4 w-4" aria-hidden="true" />
        )}
        {isLaunching ? copy.launchLoading : copy.launchIdle}
      </button>

      {launchError && (
        <div
          role="alert"
          data-testid="matrix-waterfall-error"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {launchError}
        </div>
      )}

      {launchedItems && launchedItems.length > 0 && (
        <div
          role="status"
          data-testid="matrix-waterfall-success"
          className="rounded-lg border border-primary/35 bg-card p-3 space-y-2"
        >
          <p className="text-xs font-semibold text-foreground">
            {copy.launchSuccess(launchedItems.length)}
          </p>
          <ul className="space-y-1.5">
            {launchedItems.map((slot) => (
              <li
                key={slot.slotId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/70 px-2.5 py-1.5 text-[11px]"
              >
                <span className="font-mono font-semibold text-primary">
                  {slot.badge} ({slot.aspectRatio})
                </span>
                <span className="font-mono text-muted-foreground">
                  sub_id={slot.subId} · {slot.planId}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function useWaterfallPackLauncher(params: {
  copy: ShortsClipperCopy['matrix'];
  locale: 'vi' | 'en';
  productName: string;
  baseSubId: string;
  vanityCoupon: string;
}) {
  const [productUrl, setProductUrl] = useState('');
  const [affiliateCode, setAffiliateCode] = useState('');
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [launchedItems, setLaunchedItems] = useState<
    readonly DispatchedWaterfallSlotItem[] | null
  >(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const launch = async () => {
    setLaunchError(null);
    setLaunchedItems(null);
    if (!isValidHttpUrl(productUrl)) {
      setLaunchError(params.copy.productUrlRequiredError);
      return;
    }
    if (!affiliateCode.trim()) {
      setLaunchError(params.copy.affiliateCodeRequiredError);
      return;
    }
    setIsLaunching(true);
    try {
      const res = await dispatchNicheWaterfallPackAction({
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: params.productName.trim() || params.copy.defaults.productName,
        productUrl: productUrl.trim(),
        affiliateCode: affiliateCode.trim(),
        subId: params.baseSubId.trim() || undefined,
        vanityCoupon: params.vanityCoupon.trim() || undefined,
        jurisdiction: 'GLOBAL',
        locale: params.locale,
        talkingHeadMode: 'fal_3key_economy',
      });
      if (!mountedRef.current) return;
      if (!res.success || !res.data) {
        setLaunchError(res.error ?? params.copy.launchFailedFallback);
        return;
      }
      setLaunchedItems(res.data.items);
    } catch (err) {
      if (mountedRef.current) {
        setLaunchError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (mountedRef.current) setIsLaunching(false);
    }
  };

  return {
    productUrl,
    setProductUrl,
    affiliateCode,
    setAffiliateCode,
    isLaunching,
    launchError,
    launchedItems,
    launch,
  };
}

export function MultiHookMatrixCard({ locale }: MultiHookMatrixCardProps) {
  const copy = SHORTS_CLIPPER_COPY[locale].matrix;

  const [productName, setProductName] = useState(copy.defaults.productName);
  const [painPoint, setPainPoint] = useState(copy.defaults.painPoint);
  const [proofMetric, setProofMetric] = useState(copy.defaults.proofMetric);
  const [replacedTool, setReplacedTool] = useState(copy.defaults.replacedTool);
  const [vanityCoupon, setVanityCoupon] = useState(copy.defaults.vanityCoupon);
  const [baseSubId, setBaseSubId] = useState(copy.defaults.baseSubId);
  const [layoutMode, setLayoutMode] = useState<MultiHookLayoutMode>('split_bottom_40');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const launcher = useWaterfallPackLauncher({
    copy,
    locale,
    productName,
    baseSubId,
    vanityCoupon,
  });

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const plan = useMemo(
    () =>
      buildMultiHookBatchPlan({
        productName,
        painPoint,
        proofMetric,
        replacedTool,
        vanityCoupon,
        baseSubId,
        locale,
        layoutMode,
      }),
    [productName, painPoint, proofMetric, replacedTool, vanityCoupon, baseSubId, locale, layoutMode],
  );

  const handleCopy = async (key: string, text: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedKey(key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <section
      aria-label={copy.title}
      className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-5"
    >
      <div className="space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          {copy.badge}
        </span>
        <h2 className="text-lg font-bold tracking-tight text-foreground leading-snug">
          {copy.title}
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed">{copy.subtitle}</p>
      </div>

      <MatrixInputsGrid
        copy={copy}
        productName={productName}
        painPoint={painPoint}
        proofMetric={proofMetric}
        replacedTool={replacedTool}
        vanityCoupon={vanityCoupon}
        baseSubId={baseSubId}
        onProductName={setProductName}
        onPainPoint={setPainPoint}
        onProofMetric={setProofMetric}
        onReplacedTool={setReplacedTool}
        onVanityCoupon={setVanityCoupon}
        onBaseSubId={setBaseSubId}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">{copy.layoutLabel}</span>
        <div className="inline-flex gap-1.5 rounded-xl border border-border bg-muted/40 p-1">
          <button
            type="button"
            onClick={() => setLayoutMode('split_bottom_40')}
            className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              layoutMode === 'split_bottom_40'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {copy.layoutSplit}
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode('pip_bottom_right')}
            className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              layoutMode === 'pip_bottom_right'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {copy.layoutPip}
          </button>
        </div>
      </div>

      <div
        data-testid="matrix-economics-summary"
        className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-2.5"
      >
        <p className="text-xs font-semibold text-muted-foreground">{copy.economicsTitle}</p>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-border bg-card p-2.5">
            <p className="text-[11px] text-muted-foreground">{copy.naiveLabel}</p>
            <p className="mt-1 text-base font-bold tabular-nums lining-nums text-foreground">
              {formatUsd(plan.economics.naiveThreeFullRendersUsd)}
            </p>
          </div>
          <div className="rounded-lg border border-primary/40 bg-primary/10 p-2.5">
            <p className="text-[11px] text-muted-foreground">{copy.sharedLabel}</p>
            <p className="mt-1 text-base font-bold tabular-nums lining-nums text-primary">
              {formatUsd(plan.economics.sharedBodyMatrixCostUsd)}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-2.5">
            <p className="text-[11px] text-muted-foreground">{copy.savedLabel}</p>
            <p className="mt-1 text-base font-bold tabular-nums lining-nums text-foreground">
              {formatUsd(plan.economics.savedUsd)} ({plan.economics.savedPercent}%)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground leading-relaxed">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{copy.deadHookRuleBadge}</span>
        </div>
      </div>

      <div className="space-y-3">
        {plan.variants.map((variant) => (
          <HookVariantCard
            key={variant.angleId}
            variant={variant}
            copy={copy}
            copiedKey={copiedKey}
            onCopy={(key, text) => void handleCopy(key, text)}
          />
        ))}

        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-3 space-y-1">
          <p className="font-mono text-[11px] font-semibold text-muted-foreground">
            {copy.sharedBodyBadge}
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {plan.sharedBody.bodyCue}
          </p>
        </div>
      </div>

      <WaterfallLauncherSection
        copy={copy}
        productUrl={launcher.productUrl}
        affiliateCode={launcher.affiliateCode}
        isLaunching={launcher.isLaunching}
        launchError={launcher.launchError}
        launchedItems={launcher.launchedItems}
        onProductUrl={launcher.setProductUrl}
        onAffiliateCode={launcher.setAffiliateCode}
        onLaunch={() => void launcher.launch()}
      />
    </section>
  );
}
