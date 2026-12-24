/**
 * Niche Form Product & Tracking Inputs Subcomponent
 *
 * Captures product metadata, affiliate identifiers, vanity coupons,
 * compliance jurisdiction, commission terms, and per-campaign render budget cap.
 * @module components/niche-studio/niche-form-product-inputs
 */

// i18n-namespace: nicheStudio
'use client';

import React, { useState } from 'react';
import {
  DEFAULT_MAX_RENDER_COST_CENTS,
  PROPOSED_GATE1_VERTICAL_CAP_CENTS,
} from '@/seed/config/affiliate-budget-defaults';
import {
  extractCreatorAffiliateCode,
  toSafeExternalHttpUrl,
} from '@/tree/affiliates/affiliate-code-extractor';
import { StarterPersonaQuickCreate } from './starter-persona-quick-create';

export type TalkingHeadMode = 'auto_heygen' | 'fal_3key_economy';
export type NicheBrollMode = 'auto_roi_tier' | 'standard_4beat' | 'motion_pro_i2v';
export type NicheOutputPackMode = 'single_9x16' | 'single_16x9' | 'waterfall_1long_3short';

export interface NichePersonaOption {
  id: string;
  slug: string;
  displayName: string;
  niche?: string;
}

export interface NicheProductFormValues {
  productName: string;
  productUrl: string;
  affiliateCode: string;
  subId: string;
  vanityCoupon: string;
  jurisdiction: string;
  offerId?: string;
  commissionTerms?: string;
  estimatedCommissionUsd?: number;
  productPriceUsd?: number;
  targetAccount?: string;
  maxRenderCostCents?: number;
  privacyStatus?: 'public' | 'unlisted' | 'private';
  personaId?: string;
  locale?: 'en' | 'vi';
  brollMode?: NicheBrollMode;
  talkingHeadMode?: TalkingHeadMode;
  enableMmaudioFoley?: boolean;
  outputPackMode?: NicheOutputPackMode;
  aspectRatio?: '9:16' | '16:9';
}

interface NicheFormProductInputsProps {
  values: NicheProductFormValues;
  onChange: <K extends keyof NicheProductFormValues>(field: K, value: NicheProductFormValues[K]) => void;
  personas?: NichePersonaOption[];
  personasLoaded?: boolean;
  niche?: 'saas_global' | 'crypto_global';
  locale?: 'en' | 'vi';
  partnerPortalUrl?: string | null;
  onPersonaCreated?: (persona: NichePersonaOption) => void;
  alwaysMotionPro?: boolean;
  onToggleAlwaysMotionPro?: (enabled: boolean) => void;
  t: (key: string) => string;
}

const INPUT_CLASS =
  'mt-1 w-full bg-background border border-border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-none focus:border-primary';

function OutputPackModeField({
  value,
  brollMode,
  isVi,
  onSelect,
}: {
  value: NicheOutputPackMode;
  brollMode?: NicheBrollMode;
  isVi: boolean;
  onSelect: (mode: NicheOutputPackMode) => void;
}) {
  const isWaterfallSelected = value === 'waterfall_1long_3short';
  const estimatedPackCostUsd = brollMode === 'motion_pro_i2v' ? '$3.00' : '$1.12';
  const outputPackLabel = isVi
    ? 'Chế Độ Đầu Ra & Phễu Video (Chế Độ Sản Xuất)'
    : 'Output Format & Video Funnel Mode';

  return (
    <div className="sm:col-span-2 rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="niche-output-pack-mode"
          className="block text-xs font-semibold text-foreground"
        >
          {outputPackLabel}
        </label>
        <button
          type="button"
          data-testid="quick-select-waterfall-pack-btn"
          aria-pressed={isWaterfallSelected}
          onClick={() => onSelect('waterfall_1long_3short')}
          className={`inline-flex min-h-[44px] items-center rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            isWaterfallSelected
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-primary/40 bg-background text-primary hover:bg-primary/10'
          }`}
        >
          {isVi ? '⚡ Chọn Phễu 1 Dài + 3 Ngắn' : '⚡ Select 1 Long + 3 Shorts Pack'}
        </button>
      </div>
      <select
        id="niche-output-pack-mode"
        aria-label={outputPackLabel}
        value={value}
        onChange={(e) => onSelect(e.target.value as NicheOutputPackMode)}
        className={`${INPUT_CLASS} min-h-[44px] font-medium`}
      >
        <option value="waterfall_1long_3short">
          {isVi
            ? '🔥 Phễu Chuẩn Ra Đơn: 1 Video Dài YouTube (16:9 Ngang) + 3 Video Ngắn Viral (9:16 Dọc · 3 Hook H1/H2/H3)'
            : '🔥 Conversion Waterfall Pack: 1 Long YouTube (16:9) + 3 Viral Shorts (9:16 · H1/H2/H3)'}
        </option>
        <option value="single_9x16">
          {isVi
            ? '📱 1 Video Ngắn Dọc (9:16 — YouTube Shorts / TikTok / Reels)'
            : '📱 1 Vertical Short Video (9:16 — Shorts / TikTok / Reels)'}
        </option>
        <option value="single_16x9">
          {isVi
            ? '🖥️ 1 Video Dài Ngang YouTube (16:9 — Review & Hướng Dẫn Sâu)'
            : '🖥️ 1 Long Widescreen YouTube Video (16:9 — Deep Review)'}
        </option>
      </select>
      {isWaterfallSelected && (
        <p
          data-testid="waterfall-pack-mode-hint"
          className="text-[11px] text-muted-foreground leading-relaxed tabular-nums"
        >
          {isVi
            ? `Xuất đồng bộ 4 MP4 thật: 1 trụ cột 16:9 YouTube (_long_16x9) + 3 Short 9:16 góc H1/H2/H3 (_s1_pain, _s2_vs, _s3_proof). Ước tính BYOK FAL_KEY: ~${estimatedPackCostUsd} cho 4 video (không phải doanh thu).`
            : `Dispatches 4 real MP4s: 1 x 16:9 YouTube Pillar (_long_16x9) + 3 x 9:16 Hook Shorts (_s1_pain, _s2_vs, _s3_proof). Estimated BYOK FAL_KEY cost: ~${estimatedPackCostUsd} for 4 videos (not revenue).`}
        </p>
      )}
    </div>
  );
}

function PersonaAndEngineFields({
  values,
  onChange,
  personas,
  personasLoaded,
  niche,
  effectiveLocale,
  onPersonaCreated,
  recentStarterPersona,
  alwaysMotionPro,
  onToggleAlwaysMotionPro,
  t,
}: {
  values: NicheProductFormValues;
  onChange: <K extends keyof NicheProductFormValues>(field: K, value: NicheProductFormValues[K]) => void;
  personas: NichePersonaOption[];
  personasLoaded: boolean;
  niche: 'saas_global' | 'crypto_global';
  effectiveLocale: 'en' | 'vi';
  onPersonaCreated?: (persona: NichePersonaOption) => void;
  recentStarterPersona: NichePersonaOption | null;
  alwaysMotionPro: boolean;
  onToggleAlwaysMotionPro?: (enabled: boolean) => void;
  t: (key: string) => string;
}) {
  const isVi = effectiveLocale === 'vi';
  const activeOutputPackMode: NicheOutputPackMode = values.outputPackMode ?? 'single_9x16';
  const talkingHeadLabel = isVi
    ? 'Động Cơ A-Roll KOL Talking-Head (1-Key FAL_KEY · Khuyên dùng)'
    : 'Talking-Head KOL A-Roll Engine (1-Key FAL_KEY · Recommended)';
  const rawAutoRoiLabel = t('brollModeAutoRoiTier');
  const autoRoiLabel =
    rawAutoRoiLabel === 'brollModeAutoRoiTier'
      ? isVi
        ? 'Tự động tối ưu ROI (Khuyên dùng: ~$0.28 dò kèo 4-Beat → tự mở Motion Pro khi hook thắng)'
        : 'Auto-ROI Margin Guard (Recommended: ~$0.28 4-Beat probe → unlocks Motion Pro on proven winners)'
      : rawAutoRoiLabel;

  const handleOutputPackChange = (mode: NicheOutputPackMode) => {
    onChange('outputPackMode', mode);
    onChange('aspectRatio', mode === 'single_9x16' ? '9:16' : '16:9');
  };

  return (
    <>
      <OutputPackModeField
        value={activeOutputPackMode}
        brollMode={values.brollMode}
        isVi={isVi}
        onSelect={handleOutputPackChange}
      />
      <div className="sm:col-span-2">
        <label htmlFor="niche-persona-id" className="block text-[11px] text-muted-foreground">
          {t('kolPersona')}
        </label>
        <select
          id="niche-persona-id"
          aria-label={t('kolPersona')}
          value={values.personaId ?? ''}
          onChange={(e) => onChange('personaId', e.target.value.trim() || undefined)}
          className={INPUT_CLASS}
        >
          <option value="">{t('personaStandardMode')}</option>
          {personas.map((persona) => (
            <option key={persona.id} value={persona.id}>
              {persona.displayName} ({persona.slug})
            </option>
          ))}
        </select>
        {personasLoaded && personas.length === 0 && onPersonaCreated && (
          <StarterPersonaQuickCreate
            niche={niche}
            locale={effectiveLocale}
            onCreated={onPersonaCreated}
          />
        )}
        {personas.length > 0 && recentStarterPersona && (
          <div
            role="status"
            className="mt-2 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-[11px] text-foreground"
          >
            {isVi
              ? `✓ Đã tạo & tự động chọn KOL: ${recentStarterPersona.displayName} (${recentStarterPersona.slug})`
              : `✓ Created & auto-selected KOL: ${recentStarterPersona.displayName} (${recentStarterPersona.slug})`}
          </div>
        )}
      </div>
      <div className="sm:col-span-2">
        <label
          htmlFor="niche-talking-head-mode"
          className="block text-[11px] font-medium text-muted-foreground"
        >
          {talkingHeadLabel}
        </label>
        <select
          id="niche-talking-head-mode"
          aria-label={talkingHeadLabel}
          value={values.talkingHeadMode ?? 'fal_3key_economy'}
          onChange={(e) => onChange('talkingHeadMode', e.target.value as TalkingHeadMode)}
          className={INPUT_CLASS}
        >
          <option value="fal_3key_economy">
            {isVi
              ? '1-Key KOL Trung Quốc: Kling Avatar v2 / OmniHuman v2 (~$0.28 · Khuyên dùng, chạy chung FAL_KEY)'
              : '1-Key Chinese KOL: Kling Avatar v2 / OmniHuman v2 (~$0.28 · Recommended, single FAL_KEY)'}
          </option>
          <option value="auto_heygen">
            {isVi
              ? 'Tùy chọn phụ: HeyGen Avatar IV (Chỉ khi đã có sẵn ví HeyGen riêng)'
              : 'Optional Legacy: HeyGen Avatar IV (Only if you already have a HeyGen wallet)'}
          </option>
        </select>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {isVi
            ? '~$0.28 Hook KOL Trung Quốc trên 1 ví FAL_KEY ($0/tháng) vs HeyGen tùy chọn phụ.'
            : '~$0.28 Chinese KOL Hook on 1 FAL_KEY wallet ($0/mo) vs optional HeyGen wallet.'}
        </p>
      </div>
      <div className="sm:col-span-2 space-y-2 pt-1">
        <label htmlFor="niche-broll-mode" className="block text-[11px] font-medium text-muted-foreground">
          {t('brollModeLabel')}
        </label>
        <select
          id="niche-broll-mode"
          aria-label={t('brollModeLabel')}
          value={values.brollMode ?? 'motion_pro_i2v'}
          onChange={(e) => onChange('brollMode', e.target.value as NicheBrollMode)}
          className={INPUT_CLASS}
        >
          <option value="motion_pro_i2v">
            {isVi
              ? 'Motion Cinema Pro 2026: Veo 3.1 Full + Kling v3 Pro + Kling Avatar v2 Pro + Flux 1.1 Pro Ultra Raw — Khuyên dùng Max Viral'
              : 'Motion Cinema Pro 2026: Veo 3.1 Full + Kling v3 Pro + Kling Avatar v2 Pro + Flux 1.1 Pro Ultra Raw — Recommended Max Viral'}
          </option>
          <option value="auto_roi_tier">{autoRoiLabel}</option>
          <option value="standard_4beat">{t('brollModeStandard4Beat')}</option>
        </select>
        {onToggleAlwaysMotionPro && (
          <label className="inline-flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={alwaysMotionPro}
              onChange={(e) => onToggleAlwaysMotionPro(e.target.checked)}
              className="rounded border-border"
            />
            <span>{t('brollModeAlwaysMotionPro')}</span>
          </label>
        )}
      </div>
    </>
  );
}

function AffiliateCodeField({
  value,
  extractedHint,
  safePortalUrl,
  isVi,
  onInput,
  onBlur,
  t,
}: {
  value: string;
  extractedHint: string | null;
  safePortalUrl: string | null;
  isVi: boolean;
  onInput: (raw: string) => void;
  onBlur: (raw: string) => void;
  t: (key: string) => string;
}) {
  const showExtractedHint = Boolean(extractedHint && value.trim() === extractedHint);
  return (
    <div>
      <label htmlFor="niche-affiliate-code" className="block text-[11px] text-muted-foreground">
        {t('affiliateCode')}
      </label>
      <input
        id="niche-affiliate-code"
        type="text"
        placeholder={t('affiliateCodePlaceholder')}
        value={value}
        onChange={(e) => onInput(e.target.value)}
        onBlur={(e) => onBlur(e.target.value)}
        className={INPUT_CLASS}
      />
      {showExtractedHint && (
        <p
          role="status"
          data-testid="affiliate-code-extracted-hint"
          className="mt-1 text-[11px] text-primary-text"
        >
          {isVi
            ? `✓ Đã tự tách mã ref từ link: ${extractedHint}`
            : `✓ Auto-extracted partner code: ${extractedHint}`}
        </p>
      )}
      {!showExtractedHint && !value.trim() && (
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          <span>
            {isVi
              ? 'Nhập mã ref hoặc dán nguyên link affiliate để tự bóc mã.'
              : 'Enter your ref code or paste your full affiliate link to auto-extract.'}
          </span>
          {safePortalUrl && (
            <a
              href={safePortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="affiliate-portal-shortcut"
              className="font-semibold text-primary-text underline underline-offset-2 hover:text-primary"
            >
              {isVi ? 'Lấy mã ref đối tác ↗' : 'Get partner ref code ↗'}
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function useAffiliateCodeAutoExtract(
  currentAffiliateCode: string,
  onChange: <K extends keyof NicheProductFormValues>(field: K, value: NicheProductFormValues[K]) => void,
) {
  const [extractedHint, setExtractedHint] = useState<string | null>(null);

  const handleProductUrlChange = (raw: string) => {
    onChange('productUrl', raw);
    if (!currentAffiliateCode.trim() && /^https?:\/\//i.test(raw.trim())) {
      const extracted = extractCreatorAffiliateCode(raw);
      if (extracted.extractedFromUrl && extracted.code) {
        onChange('affiliateCode', extracted.code);
        setExtractedHint(extracted.code);
      }
    }
  };

  const handleAffiliateCodeInput = (raw: string) => {
    if (/^https?:\/\//i.test(raw.trim())) {
      const extracted = extractCreatorAffiliateCode(raw);
      if (extracted.extractedFromUrl && extracted.code) {
        onChange('affiliateCode', extracted.code);
        setExtractedHint(extracted.code);
        return;
      }
    }
    setExtractedHint(null);
    onChange('affiliateCode', raw);
  };

  const handleAffiliateCodeBlur = (raw: string) => {
    if (!/^https?:\/\//i.test(raw.trim())) return;
    const extracted = extractCreatorAffiliateCode(raw);
    if (extracted.extractedFromUrl && extracted.code) {
      onChange('affiliateCode', extracted.code);
      setExtractedHint(extracted.code);
    }
  };

  return { extractedHint, handleProductUrlChange, handleAffiliateCodeInput, handleAffiliateCodeBlur };
}

function JurisdictionSelectField({
  value,
  niche,
  isVi,
  onChange,
  t,
}: {
  value: string;
  niche: 'saas_global' | 'crypto_global';
  isVi: boolean;
  onChange: (jurisdiction: string) => void;
  t: (key: string) => string;
}) {
  const isCrypto = niche === 'crypto_global';
  return (
    <div>
      <label htmlFor="niche-jurisdiction" className="block text-[11px] text-muted-foreground">
        {t('jurisdiction')}
      </label>
      <select
        id="niche-jurisdiction"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT_CLASS}
      >
        <option value="GLOBAL">
          {isCrypto
            ? isVi
              ? '⛔ Global — Chỉ SaaS (Chặn ở Crypto)'
              : '⛔ Global — SaaS Only (Blocked on Crypto)'
            : 'Global (Default)'}
        </option>
        <option value="US">
          {isCrypto ? '✓ United States (FTC & CFTC 4.41)' : 'United States (FTC & CFTC 4.41)'}
        </option>
        <option value="EU">
          {isCrypto ? '✓ European Union (MiCA Art. 7 & 53)' : 'European Union (MiCA Art. 7 & 53)'}
        </option>
        <option value="SG">
          {isCrypto
            ? isVi
              ? '⛔ Singapore (MAS PSN08 — Chặn ở Crypto)'
              : '⛔ Singapore (MAS PSN08 — Blocked on Crypto)'
            : 'Singapore (MAS PSN08)'}
        </option>
        <option value="JP">
          {isCrypto ? '✓ Japan (FSA Crypto-Asset Rules)' : 'Japan (FSA Crypto-Asset Rules)'}
        </option>
        <option value="VN">
          {isCrypto
            ? isVi
              ? '⛔ Vietnam (NĐ 52/2024 — Chặn ở Crypto)'
              : '⛔ Vietnam (Decree 52/2024 — Blocked on Crypto)'
            : 'Vietnam (Nghị định 52/2024/NĐ-CP)'}
        </option>
      </select>
      {isCrypto && (
        <p
          data-testid="crypto-jurisdiction-helper"
          className="mt-1 text-[11px] text-muted-foreground"
        >
          {isVi
            ? 'Ngách Crypto Global bắt buộc chọn US, EU hoặc JP (chặn Global / VN / SG).'
            : 'Crypto Global requires US, EU, or JP (blocks Global / VN / SG).'}
        </p>
      )}
    </div>
  );
}

export function NicheFormProductInputs({
  values,
  onChange,
  personas = [],
  personasLoaded = true,
  niche = 'saas_global',
  locale,
  partnerPortalUrl,
  onPersonaCreated,
  alwaysMotionPro = false,
  onToggleAlwaysMotionPro,
  t,
}: NicheFormProductInputsProps) {
  const [recentStarterPersona, setRecentStarterPersona] = useState<NichePersonaOption | null>(null);
  const {
    extractedHint,
    handleProductUrlChange,
    handleAffiliateCodeInput,
    handleAffiliateCodeBlur,
  } = useAffiliateCodeAutoExtract(values.affiliateCode, onChange);
  const budgetCents = values.maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS;
  const budgetUsd = (budgetCents / 100).toFixed(2);
  const effectiveLocale: 'en' | 'vi' = locale ?? values.locale ?? 'vi';
  const isVi = effectiveLocale === 'vi';
  const safePortalUrl = toSafeExternalHttpUrl(partnerPortalUrl);

  const handleStarterPersonaCreated = (persona: NichePersonaOption) => {
    setRecentStarterPersona(persona);
    onPersonaCreated?.(persona);
  };

  return (
    <div className="space-y-3 pt-2 border-t border-border">
      <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        {t('productConfig')}
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="niche-product-name" className="block text-[11px] text-muted-foreground">
            {t('productName')}
          </label>
          <input id="niche-product-name" type="text" required value={values.productName} onChange={(e) => onChange('productName', e.target.value)} className={INPUT_CLASS} />
        </div>
        <div>
          <label htmlFor="niche-product-url" className="block text-[11px] text-muted-foreground">
            {t('productUrl')}
          </label>
          <input id="niche-product-url" type="url" required value={values.productUrl} onChange={(e) => handleProductUrlChange(e.target.value)} className={INPUT_CLASS} />
        </div>
        <AffiliateCodeField
          value={values.affiliateCode}
          extractedHint={extractedHint}
          safePortalUrl={safePortalUrl}
          isVi={isVi}
          onInput={handleAffiliateCodeInput}
          onBlur={handleAffiliateCodeBlur}
          t={t}
        />
        <div>
          <label htmlFor="niche-sub-id" className="block text-[11px] text-muted-foreground">
            {t('subId')}
          </label>
          <input
            id="niche-sub-id"
            type="text"
            placeholder={t('subIdAutoPlaceholder')}
            value={values.subId}
            onChange={(e) => onChange('subId', e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="niche-vanity-coupon" className="block text-[11px] text-muted-foreground">
            {t('vanityCoupon')}
          </label>
          <input id="niche-vanity-coupon" type="text" value={values.vanityCoupon} onChange={(e) => onChange('vanityCoupon', e.target.value)} className={INPUT_CLASS} />
        </div>
        <JurisdictionSelectField
          value={values.jurisdiction}
          niche={niche}
          isVi={isVi}
          onChange={(jur) => onChange('jurisdiction', jur)}
          t={t}
        />
        <div>
          <label htmlFor="niche-commission-terms" className="block text-[11px] text-muted-foreground">
            {t('commissionTerms')}
          </label>
          <input
            id="niche-commission-terms"
            type="text"
            maxLength={300}
            aria-label={t('commissionTerms')}
            value={values.commissionTerms ?? ''}
            onChange={(e) => onChange('commissionTerms', e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="niche-estimated-commission-usd" className="block text-[11px] text-muted-foreground">
            {t('estimatedCommissionUsd')}
          </label>
          <input
            id="niche-estimated-commission-usd"
            type="number"
            min={0.01}
            step="0.01"
            placeholder={t('estimatedCommissionUsdPlaceholder')}
            aria-label={t('estimatedCommissionUsd')}
            value={values.estimatedCommissionUsd ?? ''}
            onChange={(e) => {
              const raw = e.target.value.trim();
              const parsed = raw === '' ? undefined : Number(raw);
              onChange(
                'estimatedCommissionUsd',
                parsed !== undefined && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined,
              );
            }}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="niche-privacy-status" className="block text-[11px] text-muted-foreground">
            {t('publishPrivacyStatus')}
          </label>
          <select
            id="niche-privacy-status"
            aria-label={t('publishPrivacyStatus')}
            value={values.privacyStatus ?? 'public'}
            onChange={(e) =>
              onChange('privacyStatus', e.target.value as 'public' | 'unlisted' | 'private')
            }
            className={INPUT_CLASS}
          >
            <option value="public">{t('privacyPublic')}</option>
            <option value="unlisted">{t('privacyUnlisted')}</option>
            <option value="private">{t('privacyPrivate')}</option>
          </select>
        </div>
        <div>
          <label htmlFor="niche-max-render-cost" className="block text-[11px] text-muted-foreground">
            {t('maxRenderCostCents')} (${budgetUsd} USD)
          </label>
          <input
            id="niche-max-render-cost"
            type="number"
            min={0}
            max={PROPOSED_GATE1_VERTICAL_CAP_CENTS}
            step={10}
            aria-label={t('maxRenderCostCents')}
            value={budgetCents}
            onChange={(e) => onChange('maxRenderCostCents', Number(e.target.value))}
            className={INPUT_CLASS}
          />
        </div>
        <PersonaAndEngineFields
          values={values}
          onChange={onChange}
          personas={personas}
          personasLoaded={personasLoaded}
          niche={niche}
          effectiveLocale={effectiveLocale}
          onPersonaCreated={onPersonaCreated ? handleStarterPersonaCreated : undefined}
          recentStarterPersona={recentStarterPersona}
          alwaysMotionPro={alwaysMotionPro}
          onToggleAlwaysMotionPro={onToggleAlwaysMotionPro}
          t={t}
        />
      </div>
    </div>
  );
}
