/**
 * Zone 2: `/zai-atoz` Mission Synthesizer (The Uncopyable Soul)
 *
 * Interactive Direct-Brand deal picker + custom domain override with live
 * Banned-Intermediary & Private-Host Veto Shield, Economic & Policy Armor Bar
 * (Cookie vs Trial safety + Policy Drift warning + live BYOK + 10% Holdback
 * calculator), and real-time synthesized `/zai-atoz` 3-Gate + Exit-7 CLI &
 * 18-MCP orchestration prompt box.
 *
 * Zen Design OS V2.1.0 (`DS-MKT-01`): semantic tokens only, `tabular-nums` for
 * currency/percentages/counts, `font-mono` for CLI/sub_id/tool IDs, >= 44px controls.
 *
 * @module components/video-studio/agentic-mcp-gallery/zai-atoz-mission-synthesizer
 */

'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Film,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  ZAI_BYOK_TIERS,
  ZAI_MISSION_MARKETS,
  ZAI_PUBLISH_GATES,
  computeByokCampaignCost,
  evaluateCustomDomainVeto,
  extractDomainHost,
  type DomainVetoResult,
  type ZaiByokTierId,
  type ZaiCockpitSelectableDeal,
  type ZaiMissionMarketCode,
  type ZaiPublishGateId,
} from './cockpit-types';

export interface ZaiAtozMissionSynthesizerProps {
  readonly locale: 'vi' | 'en';
  readonly deals: readonly ZaiCockpitSelectableDeal[];
  readonly onOpenFlowNle?: () => void;
}

const HOOK_COUNT_OPTIONS = [3, 4, 5, 6, 7] as const;

function buildSynthesizedCommand(params: {
  domain: string;
  market: ZaiMissionMarketCode;
  hookCount: number;
  subId: string;
  coupon: string;
  byokTier: ZaiByokTierId;
  publishGate: ZaiPublishGateId;
}): string {
  return [
    `/zai-atoz --domain "${params.domain}" --market ${params.market} --hooks ${params.hookCount} \\`,
    `  --affiliate-code "${params.subId}" --coupon "${params.coupon}" \\`,
    `  --render-tier ${params.byokTier} --publish-gate ${params.publishGate} --exit-7-lock`,
  ].join('\n');
}

function buildSynthesizedAgentPrompt(params: {
  isVi: boolean;
  brand: string;
  domain: string;
  market: ZaiMissionMarketCode;
  coupon: string;
  subId: string;
  totalUsd: number;
  byokTier: ZaiByokTierId;
  hookCount: number;
  publishGate: ZaiPublishGateId;
}): string {
  const budget = params.totalUsd.toFixed(2);
  if (params.isVi) {
    return [
      `Thực thi nhiệm vụ /zai-atoz 3 Cổng + Khóa Exit-7 cho "${params.brand}" (${params.domain}) tại thị trường ${params.market}:`,
      `1. CỔNG 1 (LOCK): Gọi sophia_zai_hunt_deals và sophia_sync_master_347_policy_ledger kiểm chứng 100% Direct-Brand (0% trung gian), khóa coupon "${params.coupon}" & sub_id "${params.subId}".`,
      `2. CỔNG 2 (PREPARE): Gọi sophia_check_byok_balance (dự toán $${budget} gồm 10% holdback, tier=${params.byokTier}, 65% Real-UI 60fps $0 M1 Max) và sophia_check_social_channel_readiness.`,
      `3. CỔNG 3 (EXECUTE + EXIT-7): Chạy sophia_plan_1long_3short_funnel (${params.hookCount} hooks), sophia_score_video_conversion, sophia_run_vlm_5pass_qa_critic, sophia_sign_c2pa_mp4_credentials, khóa publish_gate=${params.publishGate}, và đối soát $ qua sophia_zai_reconcile_direct_usd.`,
    ].join('\n');
  }
  return [
    `Execute 3-Gate + Exit-7 /zai-atoz mission for "${params.brand}" (${params.domain}) in market ${params.market}:`,
    `1. GATE 1 (LOCK): Run sophia_zai_hunt_deals and sophia_sync_master_347_policy_ledger to enforce 100% Direct-Brand (0% intermediary), locking coupon "${params.coupon}" & sub_id "${params.subId}".`,
    `2. GATE 2 (PREPARE): Run sophia_check_byok_balance (budget $${budget} incl. 10% holdback, tier=${params.byokTier}, 65% Real-UI 60fps $0 M1 Max) and sophia_check_social_channel_readiness.`,
    `3. GATE 3 (EXECUTE + EXIT-7): Run sophia_plan_1long_3short_funnel (${params.hookCount} hooks), sophia_score_video_conversion, sophia_run_vlm_5pass_qa_critic, sophia_sign_c2pa_mp4_credentials, enforce publish_gate=${params.publishGate}, and reconcile USD via sophia_zai_reconcile_direct_usd.`,
  ].join('\n');
}

function DomainVetoBanner({
  isVi,
  veto,
}: {
  readonly isVi: boolean;
  readonly veto: DomainVetoResult;
}) {
  const isPrivate = veto.reason === 'private_host';
  const title = isPrivate
    ? isVi
      ? `KHIÊN CHẶN SSRF: Từ chối địa chỉ nội bộ "${veto.matchedToken}"`
      : `SSRF SHIELD VETO: Blocked private/loopback host "${veto.matchedToken}"`
    : isVi
      ? `KHIÊN DIRECT-BRAND-ONLY: Chặn mạng trung gian "${veto.matchedToken}"`
      : `DIRECT-BRAND-ONLY VETO: Blocked intermediary network "${veto.matchedToken}"`;

  const description = isPrivate
    ? isVi
      ? 'ZAi chỉ cho phép domain SaaS công khai chuẩn HTTPS để bảo vệ hạ tầng khỏi SSRF.'
      : 'ZAi only allows public HTTPS SaaS domains to protect your workstation and cloud workers from SSRF.'
    : isVi
      ? 'ZAi cứng rắn chặn các sàn trung gian (PartnerStack, Impact, CJ, ShareASale, ClickBank, Awin, Rakuten, JVZoo, WarriorPlus, Digistore24) để tránh bị cắt phế, giữ tiền và cướp attribution. Hãy nhập trực tiếp domain của hãng SaaS.'
      : 'ZAi blocks commission-shaving intermediary networks (PartnerStack, Impact, CJ, ShareASale, ClickBank, Awin, Rakuten, JVZoo, WarriorPlus, Digistore24) to protect your recurring attribution and direct brand payout. Enter the SaaS vendor domain directly.';

  return (
    <div
      role="alert"
      data-testid="zai-intermediary-veto-alert"
      className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
    >
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-bold">{title}</p>
        <p className="text-xs leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

function EconomicPolicyArmorBar({
  isVi,
  deal,
  hookCount,
  costEstimate,
}: {
  readonly isVi: boolean;
  readonly deal: ZaiCockpitSelectableDeal;
  readonly hookCount: number;
  readonly costEstimate: {
    readonly subtotalUsd: number;
    readonly holdbackUsd: number;
    readonly totalUsd: number;
  };
}) {
  const isSafe = deal.cookieSafety === 'SAFE';
  return (
    <div
      data-testid="zai-economic-policy-armor-bar"
      className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/50 p-4 md:grid-cols-3"
    >
      <div className="space-y-1">
        <p className="text-xs font-semibold text-muted-foreground">
          {isVi ? 'Hoa Hồng & An Toàn Cookie vs Trial' : 'Commission & Cookie vs Trial Safety'}
        </p>
        <p className="text-sm font-bold text-foreground tabular-nums">
          {deal.commissionTerms} · EV ${deal.evBaseUsd.toLocaleString('en-US')}
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <span className="text-muted-foreground">
            Cookie {deal.cookieDays}d / Trial {deal.freeTrialDays}d
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold ${
              isSafe ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive'
            }`}
          >
            {isSafe ? (
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {deal.cookieSafety}
          </span>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold text-muted-foreground">
          {isVi ? 'Trạng Thái Policy Drift' : 'Policy Drift Status'}
        </p>
        {deal.policyDriftWarning ? (
          <p className="inline-flex items-start gap-1.5 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs font-semibold text-destructive">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{deal.policyDriftWarning}</span>
          </p>
        ) : (
          <p className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isVi
                ? `Sạch · Điểm ${deal.weightedScore}/100 (${deal.network})`
                : `Verified Clean · Score ${deal.weightedScore}/100 (${deal.network})`}
            </span>
          </p>
        )}
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold text-muted-foreground">
          {isVi
            ? 'Dự Toán BYOK + 10% Quỹ Dự Phòng Holdback'
            : 'BYOK Campaign Cost + 10% Holdback'}
        </p>
        <p
          data-testid="zai-byok-cost-total"
          className="text-lg font-bold tabular-nums text-foreground"
        >
          ${costEstimate.totalUsd.toFixed(2)}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {isVi
            ? `Gốc $${costEstimate.subtotalUsd.toFixed(2)} + 10% Holdback $${costEstimate.holdbackUsd.toFixed(2)} (${hookCount} hooks)`
            : `Base $${costEstimate.subtotalUsd.toFixed(2)} + 10% Holdback $${costEstimate.holdbackUsd.toFixed(2)} (${hookCount} hooks)`}
        </p>
      </div>
    </div>
  );
}

function MissionOutputTerminalBox({
  isVi,
  sanitizedSubId,
  synthesizedCommand,
  blocked,
  copiedCommand,
  copiedPrompt,
  copyError,
  onCopyCommand,
  onCopyPrompt,
  onOpenFlowNle,
}: {
  readonly isVi: boolean;
  readonly sanitizedSubId: string;
  readonly synthesizedCommand: string;
  readonly blocked: boolean;
  readonly copiedCommand: boolean;
  readonly copiedPrompt: boolean;
  readonly copyError: string | null;
  readonly onCopyCommand: () => void;
  readonly onCopyPrompt: () => void;
  readonly onOpenFlowNle?: () => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-primary/30 bg-muted/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Terminal className="h-4 w-4 text-primary" aria-hidden="true" />
          {isVi
            ? 'Lệnh Terminal /zai-atoz 3 Cổng + Khóa Exit-7'
            : 'Live /zai-atoz 3-Gate + Exit-7 Terminal Workflow'}
        </span>
        <code className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          sub_id={sanitizedSubId}
        </code>
      </div>

      <pre
        data-testid="zai-synthesized-command-box"
        className="overflow-x-auto rounded-lg border border-border bg-card p-3 font-mono text-xs leading-relaxed text-foreground"
      >
        {synthesizedCommand}
      </pre>

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          disabled={blocked}
          onClick={onCopyCommand}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {copiedCommand ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Đã sao chép /zai-atoz' : 'Copied /zai-atoz'}
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Sao chép lệnh /zai-atoz' : 'Copy /zai-atoz Command'}
            </>
          )}
        </button>

        <button
          type="button"
          disabled={blocked}
          onClick={onCopyPrompt}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
        >
          {copiedPrompt ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Đã sao chép Prompt 18-MCP' : 'Copied 18-MCP Prompt'}
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Sao chép Prompt Điều Phối 18-MCP' : 'Copy 18-MCP Agent Prompt'}
            </>
          )}
        </button>

        {onOpenFlowNle && (
          <button
            type="button"
            onClick={onOpenFlowNle}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <Film className="h-4 w-4" aria-hidden="true" />
            {isVi ? 'Đẩy Sang Bàn Dựng 60fps' : 'Send to 60fps Flow NLE'}
          </button>
        )}
      </div>

      {copyError && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {copyError}
        </p>
      )}
    </div>
  );
}

function MissionParameterInputs({
  isVi,
  affiliateCode,
  vanityCoupon,
  market,
  hookCount,
  publishGate,
  onAffiliateCodeChange,
  onVanityCouponChange,
  onMarketChange,
  onHookCountChange,
  onPublishGateChange,
}: {
  readonly isVi: boolean;
  readonly affiliateCode: string;
  readonly vanityCoupon: string;
  readonly market: ZaiMissionMarketCode;
  readonly hookCount: number;
  readonly publishGate: ZaiPublishGateId;
  readonly onAffiliateCodeChange: (value: string) => void;
  readonly onVanityCouponChange: (value: string) => void;
  readonly onMarketChange: (value: ZaiMissionMarketCode) => void;
  readonly onHookCountChange: (value: number) => void;
  readonly onPublishGateChange: (value: ZaiPublishGateId) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <label className="space-y-1 text-xs font-semibold text-foreground">
        <span>{isVi ? 'Mã Affiliate (Sub-ID)' : 'Affiliate Code'}</span>
        <input
          type="text"
          aria-label={isVi ? 'Mã Affiliate (Sub-ID)' : 'Affiliate Code'}
          value={affiliateCode}
          onChange={(e) => onAffiliateCodeChange(e.target.value)}
          className="min-h-[44px] w-full rounded-xl border border-border bg-muted/50 px-3 py-2 font-mono text-xs text-foreground"
        />
      </label>

      <label className="space-y-1 text-xs font-semibold text-foreground">
        <span>{isVi ? 'Mã Giảm Giá (Vanity Coupon)' : 'Vanity Coupon'}</span>
        <input
          type="text"
          aria-label={isVi ? 'Mã Giảm Giá (Vanity Coupon)' : 'Vanity Coupon'}
          value={vanityCoupon}
          onChange={(e) => onVanityCouponChange(e.target.value)}
          className="min-h-[44px] w-full rounded-xl border border-border bg-muted/50 px-3 py-2 font-mono text-xs text-foreground"
        />
      </label>

      <label className="space-y-1 text-xs font-semibold text-foreground">
        <span>{isVi ? 'Thị Trường (12 Quốc Gia)' : 'Market (12 Countries)'}</span>
        <select
          aria-label={isVi ? 'Thị Trường (12 Quốc Gia)' : 'Market (12 Countries)'}
          value={market}
          onChange={(e) => onMarketChange(e.target.value as ZaiMissionMarketCode)}
          className="min-h-[44px] w-full rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs text-foreground"
        >
          {ZAI_MISSION_MARKETS.map((item) => (
            <option key={item.code} value={item.code}>
              {isVi ? item.labelVi : item.labelEn}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1 text-xs font-semibold text-foreground">
        <span>{isVi ? 'Số Lượng Hook (3–7)' : 'Hook Count (3–7)'}</span>
        <select
          aria-label={isVi ? 'Số Lượng Hook (3–7)' : 'Hook Count (3–7)'}
          value={hookCount}
          onChange={(e) => onHookCountChange(Number(e.target.value))}
          className="min-h-[44px] w-full rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs tabular-nums text-foreground"
        >
          {HOOK_COUNT_OPTIONS.map((count) => (
            <option key={count} value={count}>
              {count} Hooks
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1 text-xs font-semibold text-foreground">
        <span>{isVi ? 'Cổng Xuất Bản (Publish Gate)' : 'Publish Gate'}</span>
        <select
          aria-label={isVi ? 'Cổng Xuất Bản (Publish Gate)' : 'Publish Gate'}
          value={publishGate}
          onChange={(e) => onPublishGateChange(e.target.value as ZaiPublishGateId)}
          className="min-h-[44px] w-full rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs text-foreground"
        >
          {ZAI_PUBLISH_GATES.map((gate) => (
            <option key={gate.id} value={gate.id}>
              {isVi ? gate.labelVi : gate.labelEn}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function DealPickerInputs({
  isVi,
  deals,
  selectedSlug,
  customDomain,
  onSelectDeal,
  onCustomDomainChange,
}: {
  readonly isVi: boolean;
  readonly deals: readonly ZaiCockpitSelectableDeal[];
  readonly selectedSlug: string;
  readonly customDomain: string;
  readonly onSelectDeal: (slug: string) => void;
  readonly onCustomDomainChange: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <label className="space-y-1.5 text-xs font-semibold text-foreground">
        <span>
          {isVi ? 'Chọn Kèo Direct-Brand Đã Kiểm Định' : 'Select Verified Direct-Brand Deal'}
        </span>
        <select
          aria-label={isVi ? 'Chọn Kèo Direct-Brand Đã Kiểm Định' : 'Select Verified Direct-Brand Deal'}
          value={selectedSlug}
          onChange={(e) => onSelectDeal(e.target.value)}
          className="min-h-[44px] w-full rounded-xl border border-border bg-muted/50 px-3 py-2 text-sm text-foreground"
        >
          {deals.map((deal) => (
            <option key={deal.slug} value={deal.slug}>
              {deal.brandName} ({deal.domain}) · {deal.commissionRatePct}% · EV ${deal.evBaseUsd}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1.5 text-xs font-semibold text-foreground">
        <span>
          {isVi
            ? 'Hoặc Nhập Domain SaaS Direct-Brand Riêng (Tuỳ chọn)'
            : 'Or Custom Direct-Brand SaaS Domain Override (Optional)'}
        </span>
        <input
          type="text"
          aria-label={isVi ? 'Domain SaaS Direct-Brand Riêng' : 'Custom Direct-Brand SaaS Domain'}
          value={customDomain}
          onChange={(e) => onCustomDomainChange(e.target.value)}
          placeholder="e.g. framer.com or linear.app"
          className="min-h-[44px] w-full rounded-xl border border-border bg-muted/50 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
        />
      </label>
    </div>
  );
}

function ByokTierSelector({
  isVi,
  byokTier,
  onSelectTier,
}: {
  readonly isVi: boolean;
  readonly byokTier: ZaiByokTierId;
  readonly onSelectTier: (id: ZaiByokTierId) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold text-muted-foreground">
        {isVi ? 'Tầng Render BYOK:' : 'BYOK Render Tier:'}
      </span>
      {ZAI_BYOK_TIERS.map((tier) => {
        const active = tier.id === byokTier;
        return (
          <button
            key={tier.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelectTier(tier.id)}
            className={`inline-flex min-h-[44px] items-center rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
              active
                ? 'border-primary/30 bg-primary text-primary-foreground shadow-sm'
                : 'border-border bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            {isVi ? tier.labelVi : tier.labelEn}
          </button>
        );
      })}
    </div>
  );
}

export function ZaiAtozMissionSynthesizer({
  locale,
  deals,
  onOpenFlowNle,
}: ZaiAtozMissionSynthesizerProps) {
  const isVi = locale === 'vi';
  const defaultDeal = deals[0];
  const [selectedSlug, setSelectedSlug] = useState<string>(defaultDeal?.slug ?? 'heygen');
  const [customDomain, setCustomDomain] = useState<string>('');
  const [affiliateCode, setAffiliateCode] = useState<string>('zai_founder_01');
  const [vanityCoupon, setVanityCoupon] = useState<string>(
    defaultDeal?.recommendedVanityCoupon ?? 'AVATAR20',
  );
  const [market, setMarket] = useState<ZaiMissionMarketCode>('US');
  const [hookCount, setHookCount] = useState<number>(3);
  const [byokTier, setByokTier] = useState<ZaiByokTierId>('lean_fal');
  const [publishGate, setPublishGate] = useState<ZaiPublishGateId>('telegram_preview');
  const [copiedCommand, setCopiedCommand] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const selectedDeal = useMemo(
    () => deals.find((d) => d.slug === selectedSlug) ?? deals[0],
    [deals, selectedSlug],
  );
  const domainVeto = useMemo(() => evaluateCustomDomainVeto(customDomain), [customDomain]);
  const cleanedCustomHost = useMemo(() => extractDomainHost(customDomain), [customDomain]);
  const effectiveDomain = cleanedCustomHost || selectedDeal?.domain || 'heygen.com';
  const effectiveBrand = cleanedCustomHost ? effectiveDomain : (selectedDeal?.brandName ?? 'HeyGen');
  const safeCoupon = vanityCoupon.trim() || selectedDeal?.recommendedVanityCoupon || 'SAVE20';

  const costEstimate = useMemo(
    () => computeByokCampaignCost(byokTier, hookCount),
    [byokTier, hookCount],
  );
  const sanitizedSubId = useMemo(() => {
    const base = affiliateCode.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'zai_direct';
    return `${base}_${market.toLowerCase()}_h${hookCount}`;
  }, [affiliateCode, market, hookCount]);

  const synthesizedCommand = useMemo(
    () =>
      buildSynthesizedCommand({
        domain: effectiveDomain,
        market,
        hookCount,
        subId: sanitizedSubId,
        coupon: safeCoupon,
        byokTier,
        publishGate,
      }),
    [effectiveDomain, market, hookCount, sanitizedSubId, safeCoupon, byokTier, publishGate],
  );

  const synthesizedAgentPrompt = useMemo(
    () =>
      buildSynthesizedAgentPrompt({
        isVi,
        brand: effectiveBrand,
        domain: effectiveDomain,
        market,
        coupon: safeCoupon,
        subId: sanitizedSubId,
        totalUsd: costEstimate.totalUsd,
        byokTier,
        hookCount,
        publishGate,
      }),
    [isVi, effectiveBrand, effectiveDomain, market, safeCoupon, sanitizedSubId, costEstimate.totalUsd, byokTier, hookCount, publishGate],
  );

  const handleDealChange = (nextSlug: string) => {
    setSelectedSlug(nextSlug);
    const nextDeal = deals.find((d) => d.slug === nextSlug);
    if (nextDeal) setVanityCoupon(nextDeal.recommendedVanityCoupon);
  };

  const handleCopy = async (kind: 'command' | 'prompt', text: string) => {
    setCopyError(null);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setCopyError(
          isVi
            ? 'Trình duyệt chặn clipboard — hãy bôi đen và sao chép thủ công lệnh bên dưới.'
            : 'Clipboard unavailable — please select and copy the synthesized output below manually.',
        );
        return;
      }
      await navigator.clipboard.writeText(text);
      const setter = kind === 'command' ? setCopiedCommand : setCopiedPrompt;
      setter(true);
      window.setTimeout(() => setter(false), 2000);
    } catch {
      setCopyError(
        isVi
          ? 'Không thể sao chép vào clipboard — hãy thử lại hoặc sao chép thủ công.'
          : 'Failed to copy to clipboard — please retry or copy manually.',
      );
    }
  };

  return (
    <section
      data-testid="zai-atoz-mission-synthesizer"
      aria-labelledby="zai-mission-synthesizer-heading"
      className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {isVi
              ? 'Vùng 2 · Bộ Tổng Hợp Chiến Dịch /zai-atoz'
              : 'Zone 2 · /zai-atoz Mission Synthesizer'}
          </span>
          <h3 id="zai-mission-synthesizer-heading" className="text-lg font-bold text-foreground">
            {isVi
              ? 'Tổng Hợp Lệnh /zai-atoz & Dự Toán BYOK Thực Tế'
              : 'Live /zai-atoz Command & BYOK Economics Synthesizer'}
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-xs font-semibold text-foreground tabular-nums">
          65% Real-UI 60fps $0 M1 Max
        </span>
      </div>

      <DealPickerInputs
        isVi={isVi}
        deals={deals}
        selectedSlug={selectedSlug}
        customDomain={customDomain}
        onSelectDeal={handleDealChange}
        onCustomDomainChange={setCustomDomain}
      />

      {domainVeto.blocked && <DomainVetoBanner isVi={isVi} veto={domainVeto} />}

      {selectedDeal && (
        <EconomicPolicyArmorBar
          isVi={isVi}
          deal={selectedDeal}
          hookCount={hookCount}
          costEstimate={costEstimate}
        />
      )}

      <MissionParameterInputs
        isVi={isVi}
        affiliateCode={affiliateCode}
        vanityCoupon={vanityCoupon}
        market={market}
        hookCount={hookCount}
        publishGate={publishGate}
        onAffiliateCodeChange={setAffiliateCode}
        onVanityCouponChange={setVanityCoupon}
        onMarketChange={setMarket}
        onHookCountChange={setHookCount}
        onPublishGateChange={setPublishGate}
      />

      <ByokTierSelector isVi={isVi} byokTier={byokTier} onSelectTier={setByokTier} />

      <MissionOutputTerminalBox
        isVi={isVi}
        sanitizedSubId={sanitizedSubId}
        synthesizedCommand={synthesizedCommand}
        blocked={domainVeto.blocked}
        copiedCommand={copiedCommand}
        copiedPrompt={copiedPrompt}
        copyError={copyError}
        onCopyCommand={() => void handleCopy('command', synthesizedCommand)}
        onCopyPrompt={() => void handleCopy('prompt', synthesizedAgentPrompt)}
        onOpenFlowNle={onOpenFlowNle}
      />
    </section>
  );
}
