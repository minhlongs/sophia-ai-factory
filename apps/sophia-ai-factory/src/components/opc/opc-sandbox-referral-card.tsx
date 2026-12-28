'use client';

/**
 * 1-Click Sandbox Test Partner Referral Simulator Card (X1).
 *
 * Executes `simulateSandboxPartnerReferral` strictly in memory (`simulationOnly: true`,
 * zero D1 balance writes, `NO_FAKE_REVENUE = TRUE`) so OPC operators can inspect the
 * end-to-end 6-step Sophia Partner attribution, Double-Sided Buyer Discount, 30d Escrow,
 * and W-8BEN/W-9 Tax Gate flow in 1 click.
 *
 * @module components/opc/opc-sandbox-referral-card
 */

import React, { useState } from 'react';
import {
  simulateSandboxPartnerReferral,
  type SandboxPartnerReferralResult,
} from '@/tree/affiliate/ouroboros-partner';

export interface OpcSandboxReferralCardProps {
  readonly locale: 'vi' | 'en';
  readonly partnerCode?: string;
}

export function OpcSandboxReferralCard({
  locale,
  partnerCode = 'SOVEREIGN88',
}: OpcSandboxReferralCardProps) {
  const isVi = locale === 'vi';
  const [result, setResult] = useState<SandboxPartnerReferralResult | null>(null);

  const handleRunSandbox = () => {
    setResult(
      simulateSandboxPartnerReferral({
        partnerCode,
        partnerTier: 'SOVEREIGN',
        licenseTierCode: 'MASTER',
        grossInvoiceCents: 499_900,
        attributionModel: 'position_40_20_40',
        partnerCountry: isVi ? 'VN' : 'SG',
      }),
    );
  };

  return (
    <div
      data-testid="opc-sandbox-referral-simulator"
      className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-foreground">
              {isVi
                ? 'Chạy Thử Luồng Đối Tác Sophia (1-Click Sandbox $0)'
                : '1-Click Sophia Partner Referral Simulator ($0 Sandbox)'}
            </h3>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-500">
              SANDBOX_SIMULATION
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {isVi
              ? 'Mô phỏng thuần bộ nhớ 6 bước dòng tiền (Cookie 90 ngày -> Giảm 10% khách mua -> Chống tự giới thiệu -> Ký quỹ 30 ngày -> Cổng thuế). Không ghi số dư D1 thật.'
              : 'Pure in-memory 6-step money-path dry-run (90d Cookie -> 10% Buyer Bonus -> SEC-07 Guard -> 30d Escrow -> Tax Gate). Zero D1 balance writes.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunSandbox}
          data-testid="opc-sandbox-referral-run-btn"
          className="inline-flex min-h-[44px] items-center rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 transition-opacity"
        >
          {isVi
            ? 'Chạy Thử 1 Đơn Đối Tác Sophia (Sandbox $0)'
            : 'Send 1 Test Sophia Partner Referral ($0 Sandbox)'}
        </button>
      </div>

      {result && (
        <div
          data-testid="opc-sandbox-referral-trace"
          className="space-y-3 rounded-xl border border-border/80 bg-background p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono font-bold text-primary">
              {result.badge} · {result.partnerCode} · MASTER ($4,999 -&gt; $
              {(result.offer.netInvoiceCents / 100).toFixed(2)} Net)
            </span>
            <span className="font-mono font-semibold text-emerald-500 tabular-nums lining-nums">
              {isVi ? 'Hoa hồng mô phỏng' : 'Simulated Commission'}: $
              {(result.offer.partnerCommissionCents / 100).toFixed(2)} USD
            </span>
          </div>

          <ol className="space-y-2 text-xs">
            {result.steps.map((s) => (
              <li
                key={s.code}
                className="flex flex-col gap-0.5 rounded-lg border border-border/60 bg-card px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {isVi ? s.label.vi : s.label.en}
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted-foreground">
                    {s.status}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-muted-foreground">{s.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
