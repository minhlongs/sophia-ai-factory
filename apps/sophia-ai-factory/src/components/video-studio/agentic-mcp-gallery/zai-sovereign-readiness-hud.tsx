/**
 * Zone 1: ZAi Sovereign Readiness HUD
 *
 * Flagship eyebrow, bilingual hero title, 4-state MCP API Key minting CTA
 * (`POST /api/v1/api-keys`), one-time key banner, and 4 high-density KPI cards.
 *
 * Zen Design OS V2.1.0 (`DS-MKT-01`): semantic tokens only, `tabular-nums` for
 * KPI counts/financials, `font-mono` strictly for prefixes & keys, >= 44px CTAs.
 *
 * @module components/video-studio/agentic-mcp-gallery/zai-sovereign-readiness-hud
 */

'use client';

import React from 'react';
import {
  Check,
  Copy,
  Database,
  KeyRound,
  Loader2,
  Radio,
  ShieldCheck,
  Terminal,
  Wallet,
} from 'lucide-react';
import type { ZaiSovereignCockpitSnapshot } from './cockpit-types';

export type ApiKeyMintState = 'idle' | 'loading' | 'success' | 'error';

export interface ZaiSovereignReadinessHudProps {
  readonly locale: 'vi' | 'en';
  readonly snapshot: ZaiSovereignCockpitSnapshot;
  readonly mintState: ApiKeyMintState;
  readonly mintedKey: string | null;
  readonly mintError: string | null;
  readonly copiedKey: boolean;
  readonly keyCopyError: boolean;
  readonly onCreateApiKey: () => void;
  readonly onCopyMintedKey: () => void;
}

function MintedKeyBanner({
  isVi,
  mintedKey,
  copiedKey,
  keyCopyError,
  onCopyMintedKey,
}: {
  readonly isVi: boolean;
  readonly mintedKey: string;
  readonly copiedKey: boolean;
  readonly keyCopyError: boolean;
  readonly onCopyMintedKey: () => void;
}) {
  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          {isVi
            ? 'Khóa MCP đã được tạo (chỉ hiển thị 1 lần duy nhất — hãy sao chép ngay)'
            : 'MCP API Key minted (shown ONCE — copy and store it now)'}
        </span>
        <button
          type="button"
          onClick={onCopyMintedKey}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
        >
          {copiedKey ? (
            <>
              <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {isVi ? 'Đã sao chép khóa' : 'Key Copied'}
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {isVi ? 'Sao chép API Key' : 'Copy API Key'}
            </>
          )}
        </button>
      </div>
      {keyCopyError && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {isVi
            ? 'Không thể sao chép tự động — hãy bôi đen và lưu khóa bên dưới ngay lập tức.'
            : 'Clipboard write failed — please manually select and save the key below now.'}
        </p>
      )}
      <pre className="overflow-x-auto rounded-lg border border-border bg-muted p-3 font-mono text-xs text-foreground">
        {mintedKey}
      </pre>
    </div>
  );
}

function ByokVaultKpiCard({
  locale,
  providers,
}: {
  readonly locale: 'vi' | 'en';
  readonly providers: readonly string[];
}) {
  const isVi = locale === 'vi';
  return (
    <article className="rounded-xl border border-border bg-muted/50 p-4 space-y-2">
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span>{isVi ? 'Kho Ví BYOK 0% Markup' : 'BYOK Vault · 0% Markup'}</span>
        <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
      </div>
      <p className="text-xl font-bold tabular-nums text-foreground">
        {providers.length}{' '}
        <span className="text-sm font-semibold text-muted-foreground">
          {isVi ? 'nhà cung cấp' : 'providers'}
        </span>
      </p>
      {providers.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {providers.map((provider) => (
            <code
              key={provider}
              className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-foreground"
            >
              {provider}
            </code>
          ))}
        </div>
      ) : (
        <a
          href={`/${locale}/settings`}
          className="inline-flex min-h-[44px] items-center text-xs font-semibold text-primary underline-offset-4 hover:underline"
        >
          {isVi ? 'Kết nối khóa BYOK tại /settings →' : 'Configure BYOK keys in /settings →'}
        </a>
      )}
    </article>
  );
}

function ReadinessKpiGrid({
  locale,
  snapshot,
  effectiveKeyCount,
  displayedPrefix,
}: {
  readonly locale: 'vi' | 'en';
  readonly snapshot: ZaiSovereignCockpitSnapshot;
  readonly effectiveKeyCount: number;
  readonly displayedPrefix: string | null;
}) {
  const isVi = locale === 'vi';
  const masterLabel = snapshot.isMasterUnlocked
    ? isVi
      ? 'MASTER Đã Mở Khóa'
      : 'MASTER Unlocked'
    : isVi
      ? 'Mở khóa 347 kèo ở gói MASTER'
      : 'Unlock 347 deals on MASTER';

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <article className="rounded-xl border border-border bg-muted/50 p-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>{isVi ? 'Cổng Chủ Quyền MCP' : 'MCP Sovereign Gateway'}</span>
          <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
        </div>
        <p className="text-xl font-bold tabular-nums text-foreground">
          {snapshot.mcpTotalTools} / 18 Tools
        </p>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span className="tabular-nums font-medium text-foreground">
            {isVi ? `${effectiveKeyCount} khóa hoạt động` : `${effectiveKeyCount} active keys`}
          </span>
          <span>·</span>
          {displayedPrefix ? (
            <code className="rounded bg-card px-1.5 py-0.5 font-mono text-[11px] text-foreground border border-border">
              {displayedPrefix}
            </code>
          ) : (
            <span>{isVi ? 'Chưa cấp khóa' : 'No key minted'}</span>
          )}
        </div>
      </article>

      <ByokVaultKpiCard locale={locale} providers={snapshot.byokValidatedProviders} />

      <article className="rounded-xl border border-border bg-muted/50 p-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>{isVi ? 'Sổ Cái Kèo Direct-Brand' : 'Direct-Brand Deal Ledger'}</span>
          <Database className="h-4 w-4 text-primary" aria-hidden="true" />
        </div>
        <p className="text-xl font-bold tabular-nums text-foreground">
          {snapshot.catalogTotalDeals}{' '}
          <span className="text-xs font-semibold text-muted-foreground">Audited SaaS</span>
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {snapshot.policyDriftCount}{' '}
          {isVi ? 'Policy Drifts theo dõi · ' : 'Policy Drifts Tracked · '}
          <span className="font-semibold text-primary">{masterLabel}</span>
        </p>
      </article>

      <article className="rounded-xl border border-border bg-muted/50 p-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>{isVi ? 'Kênh & Nhịp Chống Khóa' : 'Channels & Anti-Ban Pacing'}</span>
          <Radio className="h-4 w-4 text-primary" aria-hidden="true" />
        </div>
        <p className="text-xl font-bold tabular-nums text-foreground">
          {snapshot.connectedSocialChannels}{' '}
          <span className="text-sm font-semibold text-muted-foreground">
            {isVi ? 'kênh kết nối' : 'connected'}
          </span>
        </p>
        <p className="text-xs font-medium text-muted-foreground">
          6/4/4 Anti-Ban Pacing &amp; Exit-7 Lock
        </p>
      </article>
    </div>
  );
}

export function ZaiSovereignReadinessHud({
  locale,
  snapshot,
  mintState,
  mintedKey,
  mintError,
  copiedKey,
  keyCopyError,
  onCreateApiKey,
  onCopyMintedKey,
}: ZaiSovereignReadinessHudProps) {
  const isVi = locale === 'vi';
  const effectiveKeyCount = snapshot.activeApiKeyCount + (mintedKey ? 1 : 0);
  const displayedPrefix = mintedKey ? `${mintedKey.slice(0, 12)}...` : snapshot.latestApiKeyPrefix;

  return (
    <section
      data-testid="zai-sovereign-readiness-hud"
      className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            ZAi Sovereign Command Brain · MCP 2025-03-26 · Zero-IP Black-Box
          </span>
          <h2 className="text-xl font-bold leading-snug text-foreground">
            {isVi
              ? 'Bộ Não Chỉ Huy Độc Quyền ZAi: /zai-atoz & 18 Công Cụ MCP'
              : 'ZAi Sovereign Command Cockpit: /zai-atoz & 18 MCP Tools'}
          </h2>
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {isVi
              ? 'Tổng hợp lệnh /zai-atoz 3 Cổng + Khóa Exit-7, lọc 347 kèo Direct-Brand 0% trung gian, tính chi phí ví BYOK 0% markup và điều phối toàn bộ 18 công cụ MCP từ Claude Code, Cursor hoặc OpenClaw.'
              : 'Synthesize 3-Gate + Exit-7 /zai-atoz missions, audit 347 Direct-Brand SaaS offers with 0% middleman cut, price 0%-markup BYOK campaigns, and orchestrate all 18 MCP tools from Claude Code, Cursor, or OpenClaw.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateApiKey}
          disabled={mintState === 'loading'}
          aria-busy={mintState === 'loading'}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {mintState === 'loading' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {isVi ? 'Đang tạo khóa...' : 'Creating key...'}
            </>
          ) : (
            <>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Tạo Khóa MCP API Key' : 'Create MCP API Key'}
            </>
          )}
        </button>
      </div>

      {mintState === 'success' && mintedKey && (
        <MintedKeyBanner
          isVi={isVi}
          mintedKey={mintedKey}
          copiedKey={copiedKey}
          keyCopyError={keyCopyError}
          onCopyMintedKey={onCopyMintedKey}
        />
      )}

      {mintState === 'error' && mintError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          {mintError}
        </div>
      )}

      <ReadinessKpiGrid
        locale={locale}
        snapshot={snapshot}
        effectiveKeyCount={effectiveKeyCount}
        displayedPrefix={displayedPrefix}
      />
    </section>
  );
}
