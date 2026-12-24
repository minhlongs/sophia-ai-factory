/**
 * Niche Campaign Form Component
 *
 * Captures product parameters, allows $0.00 self-serve affiliate offer registration,
 * validates compliance and Gate 1 budget ceilings, and triggers storyboard plan
 * generation and Inngest dispatch.
 * @module components/niche-studio/niche-campaign-form
 */

// i18n-namespace: nicheStudio
'use client';

import React, { useEffect, useState } from 'react';
import {
  DEFAULT_MAX_RENDER_COST_CENTS,
  PROPOSED_GATE1_VERTICAL_CAP_CENTS,
} from '@/seed/config/affiliate-budget-defaults';
import {
  getWorkspaceBrollModeAction,
  saveNicheWorkspaceOfferAction,
  setWorkspaceBrollModeAction,
  type OpcGate1ReadinessReport,
} from '@/forest/actions/opc-readiness-actions';
import type { DispatchedHandoverContext } from './inline-handover-render-panel';
import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import type { ZaiRadarDeal } from '@/tree/affiliate/zai-radar';
import type { GlobalVideoLocale } from '@/seed/i18n/global-video-languages';
import {
  previewNicheVideoPlanAction,
  dispatchNicheVideoCampaignAction,
} from '@/forest/actions/niche-video-actions';
import {
  dispatchNicheWaterfallPackAction,
  type DispatchedWaterfallSlotItem,
} from '@/forest/actions/niche-waterfall-pack-actions';
import { computeDealCapitalLadderAdvice } from '@/forest/actions/niche-video-margin-guard';
import {
  NicheFormProductInputs,
  type NicheBrollMode,
  type NichePersonaOption,
  type NicheProductFormValues,
} from './niche-form-product-inputs';
import {
  NICHE_BLUEPRINTS,
  DEFAULT_SAAS_FORM_VALUES,
  DEFAULT_CRYPTO_FORM_VALUES,
  NicheAndBlueprintSelector,
} from './niche-campaign-selectors';
import { localizeNichePrerenderError } from './niche-prerender-error-localizer';
import { NichePrerenderChecklistStrip } from './niche-prerender-checklist-strip';

interface NicheCampaignFormProps {
  onPlanGenerated: (plan: NicheVideoCampaignPlan) => void;
  onDispatched: (planId: string) => void;
  onDispatchedDetails?: (details: DispatchedHandoverContext | null) => void;
  onDispatchError?: (message: string | null) => void;
  onOfferSaved?: (report: OpcGate1ReadinessReport) => void;
  readinessReport?: OpcGate1ReadinessReport | null;
  defaultLocale?: 'en' | 'vi';
  locale?: 'en' | 'vi';
  videoLanguage?: GlobalVideoLocale;
  adoptedContext?: { offerId: string; campaignId: string };
  prefilledZaiDeal?: ZaiRadarDeal | null;
  t: (key: string) => string;
}

function buildNicheCampaignPayload(params: {
  niche: 'saas_global' | 'crypto_global';
  blueprintId: string;
  formValues: NicheProductFormValues;
  effectiveDefaultLocale: 'vi' | 'en';
  videoLanguage?: GlobalVideoLocale;
  adoptedContext?: { offerId: string; campaignId: string };
}) {
  const { personaId, brollMode, outputPackMode, aspectRatio, ...restFormValues } =
    params.formValues;
  const trimmedPersonaId = personaId?.trim();
  const explicitBrollMode = brollMode === 'auto_roi_tier' ? undefined : brollMode;
  const resolvedAspectRatio: '9:16' | '16:9' | undefined =
    outputPackMode === 'single_16x9'
      ? '16:9'
      : outputPackMode === 'waterfall_1long_3short'
        ? '16:9'
        : aspectRatio;
  return {
    niche: params.niche,
    blueprintId: params.blueprintId,
    ...restFormValues,
    ...(explicitBrollMode ? { brollMode: explicitBrollMode } : {}),
    ...(trimmedPersonaId ? { personaId: trimmedPersonaId } : {}),
    ...(resolvedAspectRatio ? { aspectRatio: resolvedAspectRatio } : {}),
    offerId: params.adoptedContext?.offerId ?? params.formValues.offerId,
    ...(params.adoptedContext?.campaignId ? { campaignId: params.adoptedContext.campaignId } : {}),
    targetAudience:
      params.niche === 'saas_global'
        ? 'Software Engineers & Agency Owners'
        : 'Crypto Traders & Investors',
    locale: params.formValues.locale ?? params.effectiveDefaultLocale,
    ...(params.videoLanguage ? { videoLanguage: params.videoLanguage } : {}),
  };
}

function useWorkspaceBrollPreference(
  setFormValues: React.Dispatch<React.SetStateAction<NicheProductFormValues>>,
  setErrorMsg: React.Dispatch<React.SetStateAction<string | null>>,
) {
  const [alwaysMotionPro, setAlwaysMotionPro] = useState(false);

  useEffect(() => {
    let active = true;
    void getWorkspaceBrollModeAction()
      .then((res) => {
        if (active && res.success && res.data?.mode === 'motion_pro_i2v') {
          setAlwaysMotionPro(true);
          setFormValues((prev) => ({ ...prev, brollMode: 'motion_pro_i2v' }));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [setFormValues]);

  const toggleAlwaysMotionPro = async (enabled: boolean, currentMode: NicheBrollMode) => {
    const prevAlways = alwaysMotionPro;
    const nextFormMode: NicheBrollMode = enabled ? 'motion_pro_i2v' : 'auto_roi_tier';
    const nextWorkspaceMode: 'standard_4beat' | 'motion_pro_i2v' = enabled
      ? 'motion_pro_i2v'
      : 'standard_4beat';
    setAlwaysMotionPro(enabled);
    setFormValues((prev) => ({ ...prev, brollMode: nextFormMode }));
    try {
      const res = await setWorkspaceBrollModeAction({ mode: nextWorkspaceMode });
      if (!res.success) {
        setAlwaysMotionPro(prevAlways);
        setFormValues((prev) => ({ ...prev, brollMode: currentMode }));
        setErrorMsg(res.error || 'Failed to update workspace B-Roll preference');
      }
    } catch {
      setAlwaysMotionPro(prevAlways);
      setFormValues((prev) => ({ ...prev, brollMode: currentMode }));
      setErrorMsg('Failed to update workspace B-Roll preference');
    }
  };

  return { alwaysMotionPro, toggleAlwaysMotionPro };
}

function mergePersonasById(
  existing: NichePersonaOption[],
  incoming: NichePersonaOption[],
): NichePersonaOption[] {
  const seen = new Set(existing.map((item) => item.id));
  return [...existing, ...incoming.filter((item) => !seen.has(item.id))];
}

function useWorkspacePersonas() {
  const [personas, setPersonas] = useState<NichePersonaOption[]>([]);
  const [personasLoaded, setPersonasLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/personas')
      .then((res) =>
        res.ok ? (res.json() as Promise<{ personas?: NichePersonaOption[] }>) : null,
      )
      .then((data) => {
        if (active && Array.isArray(data?.personas)) {
          const incoming = data.personas;
          setPersonas((prev) => mergePersonasById(prev, incoming));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setPersonasLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const prependPersona = (persona: NichePersonaOption) => {
    setPersonas((prev) => [persona, ...prev.filter((item) => item.id !== persona.id)]);
  };

  return { personas, personasLoaded, prependPersona };
}

function usePrefilledZaiDeal(
  prefilledZaiDeal: ZaiRadarDeal | null | undefined,
  setNiche: React.Dispatch<React.SetStateAction<'saas_global' | 'crypto_global'>>,
  setBlueprintId: React.Dispatch<React.SetStateAction<string>>,
  setFormValues: React.Dispatch<React.SetStateAction<NicheProductFormValues>>,
  setErrorMsg: React.Dispatch<React.SetStateAction<string | null>>,
) {
  useEffect(() => {
    if (!prefilledZaiDeal) return;
    setNiche('saas_global');
    setBlueprintId(NICHE_BLUEPRINTS.saas_global[0].id);
    setFormValues((prev) => ({
      ...prev,
      productName: prefilledZaiDeal.brandName,
      productUrl: prefilledZaiDeal.productUrl,
      commissionTerms: prefilledZaiDeal.commissionTerms,
      estimatedCommissionUsd: prefilledZaiDeal.estimatedCommissionUsd,
      productPriceUsd: prefilledZaiDeal.productPriceUsd,
      vanityCoupon: prefilledZaiDeal.recommendedVanityCoupon,
    }));
    setErrorMsg(null);
  }, [prefilledZaiDeal, setBlueprintId, setErrorMsg, setFormValues, setNiche]);
}

function readDealAutoPauseFlag(deal: ZaiRadarDeal): boolean {
  const candidate = (deal as { empiricalStats?: { autoPauseRecommended?: unknown } })
    .empiricalStats;
  return candidate?.autoPauseRecommended === true;
}

function formatPrefilledCapitalLadderPill(
  deal: ZaiRadarDeal,
  locale: 'vi' | 'en',
): { readonly className: string; readonly text: string } {
  const advice = computeDealCapitalLadderAdvice({
    weightedScore: deal.weightedScore,
    decision: deal.decision,
    evBaseUsd: deal.evBaseUsd,
    termsEstimated: deal.termsEstimated,
    autoPauseRecommended: readDealAutoPauseFlag(deal),
  });
  const breakEvenLabel = advice.breakEvenViews4Beat.toLocaleString('en-US');
  if (advice.recommendedStage === 'pause_or_pivot') {
    return {
      className:
        'inline-flex items-center rounded-md border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[11px] font-sans tabular-nums font-medium text-destructive',
      text:
        locale === 'vi'
          ? `Tạm dừng / Đổi góc hook · Hòa vốn ~${breakEvenLabel} views`
          : `Pause / Pivot Hook · V_BE ~${breakEvenLabel} views`,
    };
  }
  if (advice.recommendedStage === 'tier0_flow_free') {
    const viTier0Text = deal.termsEstimated
      ? `$0.00 Flow NLE Probe khuyên dùng cho kèo ước tính · Hòa vốn ~${breakEvenLabel} views`
      : `$0.00 Flow NLE Probe khuyên dùng · Hòa vốn ~${breakEvenLabel} views`;
    return {
      className:
        'inline-flex items-center rounded-md border border-border bg-accent px-2 py-0.5 text-[11px] font-sans tabular-nums font-medium text-accent-foreground',
      text:
        locale === 'vi'
          ? viTier0Text
          : `$0.00 Flow NLE Probe recommended · V_BE ~${breakEvenLabel} views`,
    };
  }
  return {
    className:
      'inline-flex items-center rounded-md border border-primary/30 bg-secondary px-2 py-0.5 text-[11px] font-sans tabular-nums font-medium text-secondary-foreground',
    text:
      locale === 'vi'
        ? `~$0.28 1-Key Probe · Hòa vốn ~${breakEvenLabel} views`
        : `~$0.28 1-Key Probe · V_BE ~${breakEvenLabel} views`,
  };
}

function PrefilledZaiDealBanner({
  deal,
  locale,
}: {
  deal: ZaiRadarDeal;
  locale: 'vi' | 'en';
}) {
  const pill = formatPrefilledCapitalLadderPill(deal, locale);

  return (
    <div
      role="status"
      className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-foreground space-y-1.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold">
          {locale === 'vi'
            ? `Đã nạp kèo ZAi: ${deal.brandName} (${deal.weightedScore}/100)`
            : `Loaded ZAi Deal: ${deal.brandName} (${deal.weightedScore}/100)`}
        </div>
        <span data-testid="prefilled-zai-capital-ladder-pill" className={pill.className}>
          {pill.text}
        </span>
      </div>
      <p className="text-muted-foreground">
        {locale === 'vi' ? deal.hookAngleVi : deal.hookAngleEn}
      </p>
    </div>
  );
}

function NicheCampaignActionFooter({
  errorMsg,
  statusMsg,
  isSavingOffer,
  isLoading,
  overBudgetCap,
  onSaveOfferOnly,
  t,
}: {
  errorMsg: string | null;
  statusMsg: string | null;
  isSavingOffer: boolean;
  isLoading: boolean;
  overBudgetCap: boolean;
  onSaveOfferOnly: () => void;
  t: (key: string) => string;
}) {
  return (
    <>
      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive"
        >
          ⚠️ {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div
          role="status"
          className="p-3 rounded-lg bg-primary/10 border border-primary/30 text-xs text-foreground"
        >
          ✓ {statusMsg}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onSaveOfferOnly}
          disabled={isSavingOffer || isLoading}
          className="w-full py-2.5 px-3 rounded-lg bg-muted hover:bg-muted/80 font-semibold text-foreground text-xs transition-all border border-border disabled:opacity-50"
        >
          {isSavingOffer ? '...' : t('btnSaveOfferZeroCost')}
        </button>
        <button
          type="submit"
          disabled={isLoading || overBudgetCap}
          className="w-full py-2.5 px-3 rounded-lg bg-primary hover:bg-primary/90 font-bold text-primary-foreground text-xs transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
        >
          {isLoading ? t('btnGenerating') : t('btnGenerate')}
        </button>
      </div>
    </>
  );
}

function buildDispatchedHandoverContext(
  data: { planId: string; workspaceId?: string; approvalId?: string; trackedUrl: string },
  formValues: NicheProductFormValues,
  extras?: {
    aspectRatio?: '9:16' | '16:9';
    waterfallItems?: readonly DispatchedWaterfallSlotItem[];
  },
): DispatchedHandoverContext {
  return {
    planId: data.planId,
    workspaceId: data.workspaceId,
    approvalId: data.approvalId,
    trackedUrl: data.trackedUrl,
    productName: formValues.productName,
    brollMode:
      formValues.brollMode === 'auto_roi_tier' || !formValues.brollMode
        ? 'standard_4beat'
        : formValues.brollMode,
    vanityCoupon: formValues.vanityCoupon?.trim() || formValues.affiliateCode || undefined,
    productUrl: formValues.productUrl || undefined,
    ...(extras?.aspectRatio ? { aspectRatio: extras.aspectRatio } : {}),
    ...(extras?.waterfallItems && extras.waterfallItems.length > 0
      ? {
          waterfallItems: extras.waterfallItems.map((slot) => ({
            slotId: slot.slotId,
            badge: slot.badge,
            aspectRatio: slot.aspectRatio,
            planId: slot.planId,
            approvalId: slot.approvalId,
            trackedUrl: slot.trackedUrl,
            subId: slot.subId,
            funnelRoleNote: slot.funnelRoleNote,
          })),
        }
      : {}),
  };
}

async function dispatchCampaignByOutputMode(params: {
  payload: ReturnType<typeof buildNicheCampaignPayload>;
  formValues: NicheProductFormValues;
  localizeError: (code?: string, rawError?: string) => string;
  onDispatchError?: (message: string | null) => void;
  onDispatched: (planId: string) => void;
  onDispatchedDetails?: (details: DispatchedHandoverContext | null) => void;
  reportDispatchError: (msg: string) => void;
}): Promise<void> {
  const {
    payload,
    formValues,
    localizeError,
    onDispatchError,
    onDispatched,
    onDispatchedDetails,
    reportDispatchError,
  } = params;

  if (formValues.outputPackMode === 'waterfall_1long_3short') {
    const waterfallRes = await dispatchNicheWaterfallPackAction(payload);
    if (waterfallRes.success && waterfallRes.data) {
      onDispatchError?.(null);
      onDispatched(waterfallRes.data.primary.planId);
      onDispatchedDetails?.(
        buildDispatchedHandoverContext(waterfallRes.data.primary, formValues, {
          aspectRatio: '16:9',
          waterfallItems: waterfallRes.data.items,
        }),
      );
      return;
    }
    reportDispatchError(localizeError(waterfallRes.code, waterfallRes.error));
    return;
  }

  const dispatchRes = await dispatchNicheVideoCampaignAction(payload);
  if (dispatchRes.success && dispatchRes.data) {
    onDispatchError?.(null);
    onDispatched(dispatchRes.data.planId);
    onDispatchedDetails?.(
      buildDispatchedHandoverContext(dispatchRes.data, formValues, {
        aspectRatio: formValues.outputPackMode === 'single_16x9' ? '16:9' : '9:16',
      }),
    );
    return;
  }
  reportDispatchError(localizeError(dispatchRes.code, dispatchRes.error));
}

export function resolveActiveLocale(explicitLocale?: 'vi' | 'en'): 'vi' | 'en' {
  if (explicitLocale === 'en' || explicitLocale === 'vi') return explicitLocale;
  if (typeof window !== 'undefined' && /^\/en(\/|$)/.test(window.location.pathname)) return 'en';
  return 'vi';
}

export function NicheCampaignForm({
  onPlanGenerated,
  onDispatched,
  onDispatchedDetails,
  onDispatchError,
  onOfferSaved,
  readinessReport,
  defaultLocale,
  locale,
  videoLanguage,
  adoptedContext,
  prefilledZaiDeal,
  t,
}: NicheCampaignFormProps) {
  const effectiveDefaultLocale = locale ?? defaultLocale ?? resolveActiveLocale(undefined);
  const [niche, setNiche] = useState<'saas_global' | 'crypto_global'>('saas_global');
  const [blueprintId, setBlueprintId] = useState(NICHE_BLUEPRINTS.saas_global[0].id);
  const [formValues, setFormValues] = useState<NicheProductFormValues>(() => ({
    ...DEFAULT_SAAS_FORM_VALUES,
    locale: effectiveDefaultLocale,
    brollMode: 'motion_pro_i2v',
    talkingHeadMode: 'fal_3key_economy',
    outputPackMode: 'single_9x16',
  }));
  const { personas, personasLoaded, prependPersona } = useWorkspacePersonas();
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingOffer, setIsSavingOffer] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const { alwaysMotionPro, toggleAlwaysMotionPro } = useWorkspaceBrollPreference(
    setFormValues,
    setErrorMsg,
  );
  usePrefilledZaiDeal(prefilledZaiDeal, setNiche, setBlueprintId, setFormValues, setErrorMsg);

  const budgetCents = formValues.maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS;
  const overBudgetCap = budgetCents > PROPOSED_GATE1_VERTICAL_CAP_CENTS;
  const dispatchHardBlocked =
    overBudgetCap ||
    Boolean(readinessReport && (!readinessReport.adminAuthorized || !readinessReport.killSwitchReady));

  const handleInputChange = <K extends keyof NicheProductFormValues>(
    field: K,
    val: NicheProductFormValues[K],
  ) => setFormValues((prev) => ({ ...prev, [field]: val }));

  const handleNicheSwitch = (newNiche: 'saas_global' | 'crypto_global') => {
    setNiche(newNiche);
    setBlueprintId(NICHE_BLUEPRINTS[newNiche][0].id);
    setFormValues({
      ...(newNiche === 'crypto_global' ? DEFAULT_CRYPTO_FORM_VALUES : DEFAULT_SAAS_FORM_VALUES),
      locale: formValues.locale ?? effectiveDefaultLocale,
      brollMode: formValues.brollMode ?? 'motion_pro_i2v',
      talkingHeadMode: formValues.talkingHeadMode ?? 'fal_3key_economy',
      outputPackMode: formValues.outputPackMode ?? 'single_9x16',
      ...(formValues.aspectRatio ? { aspectRatio: formValues.aspectRatio } : {}),
      ...(formValues.personaId ? { personaId: formValues.personaId } : {}),
    });
    setErrorMsg(null);
    setStatusMsg(null);
  };

  const handlePersonaCreated = (persona: NichePersonaOption) => {
    prependPersona(persona);
    setFormValues((prev) => ({ ...prev, personaId: persona.id }));
  };

  const activeFormLocale: 'vi' | 'en' = formValues.locale ?? effectiveDefaultLocale;
  const partnerPortalUrl = prefilledZaiDeal?.programUrl ?? null;

  const localizeError = (code?: string, rawError?: string) =>
    localizeNichePrerenderError({ code, rawError, locale: activeFormLocale });

  const handleSaveOfferOnly = async () => {
    setIsSavingOffer(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await saveNicheWorkspaceOfferAction({
        niche,
        productName: formValues.productName,
        productUrl: formValues.productUrl,
        commissionTerms: formValues.commissionTerms || '20% Verified Affiliate Commission',
        jurisdiction: formValues.jurisdiction,
        offerId: adoptedContext?.offerId ?? formValues.offerId,
      });
      if (!res.success || !res.data) {
        setErrorMsg(localizeError(res.code, res.error || t('offerSaveError')));
        return;
      }
      setStatusMsg(t('offerSavedNotice'));
      onOfferSaved?.(res.data.report);
    } catch (err) {
      setErrorMsg(localizeError(undefined, err instanceof Error ? err.message : undefined));
    } finally {
      setIsSavingOffer(false);
    }
  };

  const reportDispatchError = (msg: string) => {
    setErrorMsg(msg);
    onDispatchError?.(msg);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    onDispatchError?.(null);
    onDispatchedDetails?.(null);
    try {
      const payload = buildNicheCampaignPayload({ niche, blueprintId, formValues, effectiveDefaultLocale, videoLanguage, adoptedContext });
      const previewRes = await previewNicheVideoPlanAction(payload);
      if (!previewRes.success || !previewRes.data) {
        reportDispatchError(localizeError(previewRes.code, previewRes.error || 'Failed to generate campaign plan'));
        return;
      }
      onPlanGenerated(previewRes.data);
      if (dispatchHardBlocked) {
        reportDispatchError(overBudgetCap ? t('budgetCapExceededWarning') : t('dispatchBlockedBySafetyGate'));
        return;
      }
      await dispatchCampaignByOutputMode({ payload, formValues, localizeError, onDispatchError, onDispatched, onDispatchedDetails, reportDispatchError });
    } catch (err) {
      reportDispatchError(localizeError(undefined, err instanceof Error ? err.message : undefined));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form
      id="niche-campaign-form"
      onSubmit={handleGenerate}
      className="space-y-5 bg-card p-5 rounded-xl border border-border"
    >
      <NicheAndBlueprintSelector
        niche={niche}
        blueprintId={blueprintId}
        onSelectNiche={handleNicheSwitch}
        onSelectBlueprint={setBlueprintId}
        t={t}
      />
      {prefilledZaiDeal && (
        <PrefilledZaiDealBanner deal={prefilledZaiDeal} locale={effectiveDefaultLocale} />
      )}
      <NicheFormProductInputs
        values={formValues}
        onChange={handleInputChange}
        personas={personas}
        personasLoaded={personasLoaded}
        niche={niche}
        locale={activeFormLocale}
        partnerPortalUrl={partnerPortalUrl}
        onPersonaCreated={handlePersonaCreated}
        alwaysMotionPro={alwaysMotionPro}
        onToggleAlwaysMotionPro={(enabled) =>
          void toggleAlwaysMotionPro(enabled, formValues.brollMode ?? 'auto_roi_tier')
        }
        t={t}
      />
      <NichePrerenderChecklistStrip
        niche={niche}
        values={formValues}
        readinessReport={readinessReport}
        partnerPortalUrl={partnerPortalUrl}
        locale={activeFormLocale}
        onQuickFixJurisdiction={(jur) => handleInputChange('jurisdiction', jur)}
      />
      <NicheCampaignActionFooter
        errorMsg={errorMsg}
        statusMsg={statusMsg}
        isSavingOffer={isSavingOffer}
        isLoading={isLoading}
        overBudgetCap={overBudgetCap}
        onSaveOfferOnly={handleSaveOfferOnly}
        t={t}
      />
    </form>
  );
}
