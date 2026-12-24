/**
 * In-Studio 4-Gate Pre-Render Readiness Checklist Strip
 *
 * Evaluates live form inputs and Gate 1 readiness at $0.00 before clicking Render,
 * surfaces one-click fixes (e.g. Crypto jurisdiction -> US, partner portal ref link),
 * and embeds the expandable 4-Scenario Pre-Render Setup Playbook drawer.
 *
 * @module components/niche-studio/niche-prerender-checklist-strip
 */

'use client';

import React from 'react';
import { Link } from '@/navigation';
import {
  DEFAULT_MAX_RENDER_COST_CENTS,
  PROPOSED_GATE1_VERTICAL_CAP_CENTS,
} from '@/seed/config/affiliate-budget-defaults';
import { toSafeExternalHttpUrl } from '@/tree/affiliates/affiliate-code-extractor';
import type { OpcGate1ReadinessReport } from '@/forest/actions/opc-readiness-actions';
import type { NicheProductFormValues } from './niche-form-product-inputs';
import { NichePrerenderScenariosDrawer } from './niche-prerender-scenarios-drawer';

export interface NichePrerenderChecklistStripProps {
  niche: 'saas_global' | 'crypto_global';
  values: NicheProductFormValues;
  readinessReport?: OpcGate1ReadinessReport | null;
  partnerPortalUrl?: string | null;
  locale: 'vi' | 'en';
  onQuickFixJurisdiction: (jurisdiction: string) => void;
}

const ALLOWED_CRYPTO_JURISDICTIONS = new Set(['US', 'EU', 'JP']);
const RAW_HTTP_URL_RE = /^https?:\/\//i;

function GateStatusBadge({ ok, warn }: { ok: boolean; warn?: boolean }) {
  if (ok) {
    return (
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 font-mono text-[10px] font-bold text-primary-text">
        ✓
      </span>
    );
  }
  return (
    <span
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-bold ${
        warn
          ? 'border-border bg-muted text-foreground'
          : 'border-destructive/30 bg-destructive/10 text-destructive'
      }`}
    >
      !
    </span>
  );
}

function Gate1Detail({ report, isVi }: { report: OpcGate1ReadinessReport; isVi: boolean }) {
  if (!report.adminAuthorized) {
    return (
      <p className="text-[11px] text-destructive">
        {isVi
          ? 'Cần quyền Quản Trị Workspace (Admin) để khởi chạy chiến dịch.'
          : 'Workspace Admin authorization is required to dispatch campaigns.'}
      </p>
    );
  }
  if (!report.killSwitchReady) {
    return (
      <p className="text-[11px] text-destructive">
        {isVi
          ? 'Mở khóa Kill Switch ở thẻ Gate 1 phía trên.'
          : 'Disarm Kill Switch in the Gate 1 card above.'}
      </p>
    );
  }
  return (
    <div className="text-[11px] text-destructive flex flex-wrap items-center gap-1.5">
      <span>
        {isVi ? 'Cần dán 1 khóa FAL_KEY trong Cài đặt.' : 'Paste your 1-Key FAL_KEY in Settings.'}
      </span>
      <Link
        href="/dashboard/settings?tab=apiKeys"
        className="font-semibold text-primary-text underline underline-offset-2"
      >
        {isVi ? 'Mở Cài đặt API Keys ↗' : 'Open API Keys Settings ↗'}
      </Link>
    </div>
  );
}

function Gate2Detail({
  isRawUrlInCode,
  safePortalUrl,
  isVi,
}: {
  isRawUrlInCode: boolean;
  safePortalUrl: string | null;
  isVi: boolean;
}) {
  const msg = isRawUrlInCode
    ? isVi
      ? 'Đường dẫn này chưa chứa mã ref đối tác — hãy dán link affiliate có mã ref hoặc nhập mã trực tiếp.'
      : 'This URL does not contain a partner code — paste a referral link or enter your code directly.'
    : isVi
      ? 'Chưa có mã ref cá nhân — dán mã hoặc nguyên link affiliate vào ô trên (chưa tốn $0.00).'
      : 'Missing personal ref code — enter code or paste full affiliate URL above ($0.00 spent).';

  return (
    <div className="text-[11px] text-destructive flex flex-wrap items-center gap-1.5">
      <span>{msg}</span>
      {safePortalUrl && (
        <a
          href={safePortalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-primary-text underline underline-offset-2"
        >
          {isVi ? 'Đăng ký & lấy mã ref ↗' : 'Sign up & get partner ref ↗'}
        </a>
      )}
    </div>
  );
}

function computeGateStates(
  niche: 'saas_global' | 'crypto_global',
  values: NicheProductFormValues,
  readinessReport?: OpcGate1ReadinessReport | null,
) {
  const gate1Ready =
    !readinessReport ||
    (readinessReport.adminAuthorized &&
      readinessReport.killSwitchReady &&
      readinessReport.voiceByokReady &&
      readinessReport.videoByokReady);

  const trimmedCode = values.affiliateCode.trim();
  const isRawUrlInCode = RAW_HTTP_URL_RE.test(trimmedCode);
  const affiliateReady =
    trimmedCode.length > 0 && trimmedCode.toLowerCase() !== 'sophia_partner' && !isRawUrlInCode;

  const normalizedJurisdiction = (values.jurisdiction || 'GLOBAL').trim().toUpperCase();
  const jurisdictionReady =
    niche === 'saas_global' || ALLOWED_CRYPTO_JURISDICTIONS.has(normalizedJurisdiction);

  const budgetCents = values.maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS;
  const overBudget = budgetCents > PROPOSED_GATE1_VERTICAL_CAP_CENTS;
  const termsText = values.commissionTerms ?? '';
  const hasEstimatedUsd =
    typeof values.estimatedCommissionUsd === 'number' &&
    Number.isFinite(values.estimatedCommissionUsd) &&
    values.estimatedCommissionUsd > 0;
  const mieuToanReady =
    !overBudget && (hasEstimatedUsd || /\$\s*\d/.test(termsText) || !/%/.test(termsText));

  return {
    gate1Ready,
    isRawUrlInCode,
    affiliateReady,
    normalizedJurisdiction,
    jurisdictionReady,
    budgetCents,
    budgetUsd: (budgetCents / 100).toFixed(2),
    overBudget,
    mieuToanReady,
    passedCount: [gate1Ready, affiliateReady, jurisdictionReady, mieuToanReady].filter(Boolean)
      .length,
  };
}

export function NichePrerenderChecklistStrip({
  niche,
  values,
  readinessReport,
  partnerPortalUrl,
  locale,
  onQuickFixJurisdiction,
}: NichePrerenderChecklistStripProps) {
  const isVi = locale === 'vi';
  const safePortalUrl = toSafeExternalHttpUrl(partnerPortalUrl);
  const gates = computeGateStates(niche, values, readinessReport);

  return (
    <div
      data-testid="niche-prerender-checklist"
      className="rounded-xl border border-border bg-muted/40 p-3.5 space-y-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold text-foreground">
          {isVi
            ? 'Kiểm Tra 4 Cổng Trước Khi Render ($0.00)'
            : '4-Gate Pre-Render Readiness Check ($0.00)'}
        </div>
        <span className="rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary-text">
          {gates.passedCount}/4 {isVi ? 'Sẵn sàng' : 'Ready'}
        </span>
      </div>

      <ul className="space-y-2">
        <li className="flex items-start gap-2" data-testid="prerender-gate-1">
          <GateStatusBadge ok={gates.gate1Ready} />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="font-medium text-foreground">
              {isVi
                ? '1. Khóa 1-Key FAL_KEY & Công Tắc An Toàn (Gate 1)'
                : '1. 1-Key FAL_KEY & Safety Kill Switch (Gate 1)'}
            </div>
            {!gates.gate1Ready && readinessReport && (
              <Gate1Detail report={readinessReport} isVi={isVi} />
            )}
          </div>
        </li>

        <li className="flex items-start gap-2" data-testid="prerender-gate-2">
          <GateStatusBadge ok={gates.affiliateReady} />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="font-medium text-foreground">
              {isVi ? '2. Mã Tiếp Thị Cá Nhân (Affiliate Code)' : '2. Personal Affiliate Code'}
            </div>
            {!gates.affiliateReady && (
              <Gate2Detail
                isRawUrlInCode={gates.isRawUrlInCode}
                safePortalUrl={safePortalUrl}
                isVi={isVi}
              />
            )}
          </div>
        </li>

        <li className="flex items-start gap-2" data-testid="prerender-gate-3">
          <GateStatusBadge ok={gates.jurisdictionReady} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="font-medium text-foreground">
              {isVi
                ? `3. Luật Khu Vực Pháp Lý (${niche} × ${gates.normalizedJurisdiction})`
                : `3. Jurisdiction Compliance (${niche} × ${gates.normalizedJurisdiction})`}
            </div>
            {!gates.jurisdictionReady && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-destructive">
                <span>
                  {isVi
                    ? `Crypto Global chặn ${gates.normalizedJurisdiction} (chỉ cho phép US / EU / JP).`
                    : `Crypto Global blocks ${gates.normalizedJurisdiction} (US / EU / JP only).`}
                </span>
                <button
                  type="button"
                  data-testid="prerender-quickfix-us"
                  onClick={() => onQuickFixJurisdiction('US')}
                  className="rounded-md border border-primary/30 bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary-text hover:bg-primary/20 transition-colors"
                >
                  {isVi ? 'Đổi sang US (FTC/CFTC)' : 'Switch to US (FTC/CFTC)'}
                </button>
              </div>
            )}
          </div>
        </li>

        <li className="flex items-start gap-2" data-testid="prerender-gate-4">
          <GateStatusBadge ok={gates.mieuToanReady} warn={!gates.overBudget} />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="font-medium text-foreground">
              {isVi
                ? `4. Toán Học Miếu Toán & Trần Chi Phí (${gates.budgetCents} xu = $${gates.budgetUsd})`
                : `4. Miếu Toán Math & Render Cap (${gates.budgetCents}¢ = $${gates.budgetUsd})`}
            </div>
            {gates.overBudget ? (
              <p className="text-[11px] text-destructive">
                {isVi
                  ? 'Vượt trần Gate 1 (2.500 xu = $25.00). Hạ về 120–250 xu.'
                  : 'Exceeds Gate 1 ceiling (2,500¢ = $25.00). Lower to 120–250¢.'}
              </p>
            ) : (
              !gates.mieuToanReady && (
                <p className="text-[11px] text-muted-foreground">
                  {isVi
                    ? 'Điền Hoa Hồng Ước Tính USD để mở khóa Miếu Toán Tier 2 cho kèo % MRR.'
                    : 'Fill Estimated Commission USD to unlock Miếu Toán Tier 2 for % MRR deals.'}
                </p>
              )
            )}
          </div>
        </li>
      </ul>

      <NichePrerenderScenariosDrawer locale={locale} />
    </div>
  );
}
