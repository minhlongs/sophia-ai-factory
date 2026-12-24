'use client';

/**
 * Sophia 39-Engine Live Mission Control (MD3 Expressive).
 *
 * Renders the single-viewport 5-Stage Cinematic Assembly Line by default
 * (with toggle to the full catalog grid), executes all 39 live engines via
 * POST /api/studio/pipeline/execute, surfaces inline role="alert" on failures,
 * injects live metrics into StudioInspectorDrawer, and produces a shareable
 * 39/39 Verified Receipt Card.
 *
 * @module components/studio-kit/studio-command-palette
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import {
  SOPHIA_STUDIO_CAPABILITIES,
  filterCapabilities,
  type CapabilityCategory,
  type StudioCapabilitySpec,
} from '@/seed/ui/studio-capability-registry';
import {
  DEFAULT_LIVE_PIPELINE_INPUT,
  evaluateSingleEngineLive,
  type EngineLiveTelemetry,
} from '@/seed/ui/live-pipeline-runner';
import {
  buildPipelineVerifiedReceipt,
  groupCapabilitiesIntoStages,
  type PipelineVerifiedReceipt,
} from '@/seed/ui/pipeline-stage-manifest';
import { PipelineAssemblyMatrix } from './pipeline-assembly-matrix';
import { PipelineVerifiedReceiptCard } from './pipeline-verified-receipt-card';
import {
  OpcCommanderRoeBar,
  regionToCountry,
  regionToJurisdiction,
  type CommanderRoeConfig,
} from './opc-commander-roe-bar';
import { StudioKpiStrip } from './studio-kpi-strip';
import { StudioInspectorDrawer } from './studio-inspector-drawer';

export interface StudioCommandPaletteProps {
  readonly locale: 'vi' | 'en';
  readonly capabilities?: readonly StudioCapabilitySpec[];
  readonly campaignDraft?: {
    readonly script: string;
    readonly platform: CommanderRoeConfig['platform'] | 'generic';
    readonly region: CommanderRoeConfig['region'] | 'GLOBAL';
  };
}

interface ExecutePipelineResponse {
  readonly ok?: boolean;
  readonly error?: string;
  readonly executedAt?: string;
  readonly telemetrySource?: 'live_d1' | 'default_sample';
  readonly results?: readonly EngineLiveTelemetry[];
}

const VALID_TELEMETRY_STATES = new Set(['passed', 'warning', 'blocked']);

function pickLocale(locale: 'vi' | 'en', vi: string, en: string): string {
  return locale === 'vi' ? vi : en;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function resolveEngineTelemetry(
  capId: string,
  serverMap: Map<string, EngineLiveTelemetry> | null,
): EngineLiveTelemetry | undefined {
  return serverMap
    ? serverMap.get(capId)
    : evaluateSingleEngineLive(capId, DEFAULT_LIVE_PIPELINE_INPUT);
}

function isValidTelemetryItem(
  item: EngineLiveTelemetry,
  validIds: Set<string>,
  serverMap: Map<string, EngineLiveTelemetry>,
): boolean {
  if (!item || typeof item.engineId !== 'string' || !validIds.has(item.engineId)) return false;
  if (!VALID_TELEMETRY_STATES.has(item.state) || serverMap.has(item.engineId)) return false;
  if (typeof item.metricOutput !== 'string') return false;
  if (typeof item.detail?.vi !== 'string' || typeof item.detail?.en !== 'string') return false;
  return typeof item.durationMs === 'number' && Number.isFinite(item.durationMs) && item.durationMs >= 0;
}

function parseServerTelemetryMap(
  results: readonly EngineLiveTelemetry[],
  orderedCapabilities: readonly StudioCapabilitySpec[],
): Map<string, EngineLiveTelemetry> | null {
  const validIds = new Set(orderedCapabilities.map((c) => c.id));
  const serverMap = new Map<string, EngineLiveTelemetry>();
  for (const item of results) {
    if (!isValidTelemetryItem(item, validIds, serverMap)) return null;
    serverMap.set(item.engineId, item);
  }
  return serverMap;
}

function validatePipelineInputs(
  campaignDraft: StudioCommandPaletteProps['campaignDraft'],
  roeScript: string,
  locale: 'vi' | 'en',
): string | null {
  if (campaignDraft?.platform === 'generic' || campaignDraft?.region === 'GLOBAL') {
    return pickLocale(
      locale,
      'Vui lòng chọn nền tảng cụ thể (TikTok/YT Shorts/Reels/FB Reels) và thị trường pháp lý (VN/US/EU/UK/SG) trước khi chạy.',
      'Select a specific platform and compliance region (VN/US/EU/UK/SG) before running the pipeline.',
    );
  }
  if (!roeScript.trim()) {
    return pickLocale(
      locale,
      'Vui lòng nhập kịch bản chiến dịch trước khi chạy 39 động cơ (hoặc chọn chế độ kiểm tra mẫu cục bộ).',
      'Enter a campaign script before running the 39 engines (or explicitly select local sample check).',
    );
  }
  return null;
}

function formatServerError(detail: string, locale: 'vi' | 'en'): string {
  return pickLocale(
    locale,
    `Không thể kết nối máy chủ thực thi (${detail}). Bạn có thể thử lại hoặc chạy kiểm tra cục bộ.`,
    `Pipeline server request failed (${detail}). Retry or run local browser verification.`,
  );
}

function buildInspectedCapability(
  selected: StudioCapabilitySpec | null,
  liveTelemetry: Record<string, EngineLiveTelemetry>,
): StudioCapabilitySpec | null {
  if (!selected) return null;
  const tel = liveTelemetry[selected.id];
  if (!tel) return selected;
  const tone: 'success' | 'warning' | 'danger' =
    tel.state === 'passed' ? 'success' : tel.state === 'warning' ? 'warning' : 'danger';
  return {
    ...selected,
    summary: {
      vi: `${selected.summary.vi} — ${tel.detail.vi}`,
      en: `${selected.summary.en} — ${tel.detail.en}`,
    },
    inspectorFields: [
      {
        key: 'live_output',
        label: { vi: 'Kết quả vừa chạy', en: 'Live Output' },
        value: tel.metricOutput,
        tone,
      },
      {
        key: 'live_ms',
        label: { vi: 'Thời gian xử lý', en: 'Execution Time' },
        value: `${tel.durationMs} ms`,
        tone: 'neutral' as const,
      },
      ...selected.inspectorFields,
    ],
  };
}

function getRunButtonLabel(
  isPipelineRunning: boolean,
  completedCount: number,
  totalCount: number,
  receipt: PipelineVerifiedReceipt | null,
  locale: 'vi' | 'en',
): string {
  if (isPipelineRunning) {
    return pickLocale(locale, `Đang chạy ${completedCount}/${totalCount}…`, `Running ${completedCount}/${totalCount}…`);
  }
  if (receipt) {
    return pickLocale(
      locale,
      `Chạy Lại 39 Động Cơ (${receipt.totalComputeMs.toFixed(1)}ms)`,
      `Re-Run 39 Engines (${receipt.totalComputeMs.toFixed(1)}ms)`,
    );
  }
  return pickLocale(locale, 'Chạy 39 Động Cơ Realtime', 'Run 39-Engine Live Pipeline');
}

function CommandPaletteHeader({
  locale,
  isPipelineRunning,
  completedCount,
  totalCount,
  receipt,
  query,
  viewMode,
  onRunRealtime,
  onQueryChange,
  onViewModeChange,
}: {
  readonly locale: 'vi' | 'en';
  readonly isPipelineRunning: boolean;
  readonly completedCount: number;
  readonly totalCount: number;
  readonly receipt: PipelineVerifiedReceipt | null;
  readonly query: string;
  readonly viewMode: 'assembly' | 'catalog';
  readonly onRunRealtime: () => void;
  readonly onQueryChange: (value: string) => void;
  readonly onViewModeChange: (mode: 'assembly' | 'catalog') => void;
}) {
  const eyebrow = isPipelineRunning
    ? pickLocale(locale, 'REC • ĐANG CHẠY DÂY CHUYỀN THỰC TẾ', 'REC • LIVE PIPELINE EXECUTING')
    : pickLocale(
        locale,
        `NHÀ MÁY TỰ ĐỘNG • ${totalCount}/${totalCount} ĐỘNG CƠ SẴN SÀNG`,
        `AUTONOMOUS FACTORY • ${totalCount}/${totalCount} ENGINES READY`,
      );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="font-code text-[11px] font-bold uppercase tracking-wider text-primary">
          {eyebrow}
        </p>
        <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground sm:text-xl">
          {pickLocale(locale, 'Dây Chuyền 39 Động Cơ AI (5 Bước Khép Kín)', '39-Engine Live AI Assembly Line (5-Stage)')}
        </h2>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="run-39-engines-btn"
          disabled={isPipelineRunning}
          onClick={onRunRealtime}
          className="md3-pill-button inline-flex min-h-[44px] items-center gap-2 bg-primary px-5 text-xs font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <span className="font-code md3-tabular-nums">
            {getRunButtonLabel(isPipelineRunning, completedCount, totalCount, receipt, locale)}
          </span>
        </button>

        <input
          id="sophia-studio-cmdk-input"
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={pickLocale(locale, 'Tìm nhanh 39 động cơ (⌘K)…', 'Search 39 engines (⌘K)…')}
          className="min-h-[44px] w-full rounded-full border border-border bg-background px-4 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none sm:w-56"
        />

        <div className="inline-flex rounded-full border border-border bg-background p-0.5">
          <button
            type="button"
            onClick={() => onViewModeChange('assembly')}
            className={`min-h-[40px] rounded-full px-3 text-xs font-semibold transition-colors ${
              viewMode === 'assembly' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {pickLocale(locale, 'Dây chuyền 5 Bước', '5-Stage Line')}
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('catalog')}
            className={`min-h-[40px] rounded-full px-3 text-xs font-semibold transition-colors ${
              viewMode === 'catalog' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {pickLocale(locale, 'Danh mục', 'Catalog')}
          </button>
        </div>
      </div>
    </div>
  );
}

async function fetchRealtimePipelineTelemetry(
  roe: CommanderRoeConfig,
  orderedCapabilities: readonly StudioCapabilitySpec[],
  locale: 'vi' | 'en',
): Promise<
  | {
      readonly ok: true;
      readonly serverMap: Map<string, EngineLiveTelemetry>;
      readonly executedAt: string;
      readonly telemetrySource: 'live_d1' | 'default_sample';
    }
  | { readonly ok: false; readonly error: string }
> {
  const country = regionToCountry(roe.region);
  const payloadBody = {
    script: roe.script.trim(),
    platform: roe.platform,
    jurisdiction: regionToJurisdiction(roe.region),
    ...(country ? { country } : {}),
    postsToday: DEFAULT_LIVE_PIPELINE_INPUT.postsToday,
    ...(roe.useLiveD1Gross ? {} : { grossUsd: roe.customGrossUsd }),
  };

  try {
    const resp = await fetch('/api/studio/pipeline/execute', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
      body: JSON.stringify(payloadBody),
    });
    const payload = (await resp.json().catch(() => ({}))) as ExecutePipelineResponse;
    if (!resp.ok || payload.ok === false || !Array.isArray(payload.results)) {
      return { ok: false, error: formatServerError(payload.error || `HTTP ${resp.status}`, locale) };
    }
    const serverMap = parseServerTelemetryMap(payload.results, orderedCapabilities);
    if (!serverMap) {
      return {
        ok: false,
        error: pickLocale(
          locale,
          'Phản hồi từ máy chủ chứa kết quả trùng lặp, không hợp lệ hoặc không thuộc danh mục 39 động cơ.',
          'Server response contained duplicate, unknown, or malformed engine telemetry.',
        ),
      };
    }
    return {
      ok: true,
      serverMap,
      executedAt: payload.executedAt ?? new Date().toISOString(),
      telemetrySource: payload.telemetrySource ?? 'default_sample',
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: formatServerError(detail, locale) };
  }
}

function CommandPaletteBody({
  locale,
  runError,
  viewMode,
  stages,
  matchedIds,
  filtered,
  selected,
  activeEngineId,
  liveTelemetry,
  receipt,
  inspectedCapability,
  onRunLocalBrowserCheck,
  onSelectEngine,
  onCloseInspector,
}: {
  readonly locale: 'vi' | 'en';
  readonly runError: string | null;
  readonly viewMode: 'assembly' | 'catalog';
  readonly stages: ReturnType<typeof groupCapabilitiesIntoStages>;
  readonly matchedIds: Set<string>;
  readonly filtered: readonly StudioCapabilitySpec[];
  readonly selected: StudioCapabilitySpec | null;
  readonly activeEngineId: string | null;
  readonly liveTelemetry: Record<string, EngineLiveTelemetry>;
  readonly receipt: PipelineVerifiedReceipt | null;
  readonly inspectedCapability: StudioCapabilitySpec | null;
  readonly onRunLocalBrowserCheck: () => void;
  readonly onSelectEngine: (cap: StudioCapabilitySpec) => void;
  readonly onCloseInspector: () => void;
}) {
  return (
    <>
      {runError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/35 bg-[var(--error-container)] p-3.5 text-xs font-medium text-[var(--on-error-container)]"
        >
          <span>{runError}</span>
          <button
            type="button"
            onClick={onRunLocalBrowserCheck}
            className="md3-pill-button inline-flex min-h-[44px] items-center border border-destructive/40 bg-background px-3.5 text-xs font-semibold text-foreground hover:bg-muted"
          >
            {pickLocale(locale, 'Chạy kiểm tra cục bộ', 'Run Local Browser Check')}
          </button>
        </div>
      ) : null}

      {viewMode === 'assembly' ? (
        <PipelineAssemblyMatrix
          locale={locale}
          stages={stages}
          matchedIds={matchedIds}
          selectedId={selected?.id ?? null}
          activeEngineId={activeEngineId}
          liveTelemetry={liveTelemetry}
          onSelectEngine={onSelectEngine}
        />
      ) : (
        <StudioKpiStrip
          capabilities={filtered}
          locale={locale}
          selectedId={selected?.id ?? null}
          onSelect={onSelectEngine}
          liveTelemetry={liveTelemetry}
          activeEngineId={activeEngineId}
        />
      )}

      <PipelineVerifiedReceiptCard locale={locale} receipt={receipt} />

      <StudioInspectorDrawer
        capability={inspectedCapability}
        locale={locale}
        onClose={onCloseInspector}
      />
    </>
  );
}

export function StudioCommandPalette({
  locale,
  capabilities = SOPHIA_STUDIO_CAPABILITIES,
  campaignDraft,
}: StudioCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [category] = useState<CapabilityCategory | 'all'>('all');
  const [viewMode, setViewMode] = useState<'assembly' | 'catalog'>('assembly');
  const [selected, setSelected] = useState<StudioCapabilitySpec | null>(null);
  const [liveTelemetry, setLiveTelemetry] = useState<Record<string, EngineLiveTelemetry>>({});
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);
  const [activeEngineId, setActiveEngineId] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PipelineVerifiedReceipt | null>(null);
  const [roe, setRoe] = useState<CommanderRoeConfig>({
    script: campaignDraft?.script ?? DEFAULT_LIVE_PIPELINE_INPUT.script,
    platform: campaignDraft?.platform && campaignDraft.platform !== 'generic' ? campaignDraft.platform : 'tiktok',
    region: campaignDraft?.region && campaignDraft.region !== 'GLOBAL' ? campaignDraft.region : 'VN',
    useLiveD1Gross: true,
    customGrossUsd: DEFAULT_LIVE_PIPELINE_INPUT.grossUsd,
  });
  const runTokenRef = useRef(0);

  const hasDraft = campaignDraft !== undefined;
  const draftScript = campaignDraft?.script;
  const draftPlatform = campaignDraft?.platform;
  const draftRegion = campaignDraft?.region;

  useEffect(() => {
    if (!hasDraft || draftScript === undefined) return;
    setRoe((prev) => ({
      ...prev,
      script: draftScript,
      ...(draftPlatform && draftPlatform !== 'generic' ? { platform: draftPlatform } : {}),
      ...(draftRegion && draftRegion !== 'GLOBAL' ? { region: draftRegion } : {}),
    }));
  }, [hasDraft, draftScript, draftPlatform, draftRegion]);

  const stages = useMemo(() => groupCapabilitiesIntoStages(capabilities), [capabilities]);
  const orderedCapabilities = useMemo(
    () => stages.flatMap((s) => s.capabilities),
    [stages],
  );
  const filtered = useMemo(
    () => filterCapabilities(capabilities, { query, category, inspectorMode: true }),
    [capabilities, query, category],
  );
  const matchedIds = useMemo(() => new Set(filtered.map((c) => c.id)), [filtered]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.getElementById('sophia-studio-cmdk-input')?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function finalizeSequence(
    token: number,
    collected: Record<string, EngineLiveTelemetry>,
    executedAt: string,
    telemetrySource: 'live_d1' | 'default_sample',
    replaceTelemetry: boolean,
  ) {
    if (runTokenRef.current !== token) return;
    if (replaceTelemetry) setLiveTelemetry(collected);
    setActiveEngineId(null);
    setIsPipelineRunning(false);
    setReceipt(
      buildPipelineVerifiedReceipt(collected, executedAt, telemetrySource, orderedCapabilities.length),
    );
  }

  async function commitSequence(
    token: number,
    serverMap: Map<string, EngineLiveTelemetry> | null,
    executedAt: string,
    telemetrySource: 'live_d1' | 'default_sample',
  ) {
    const collected: Record<string, EngineLiveTelemetry> = {};

    if (prefersReducedMotion()) {
      for (const cap of orderedCapabilities) {
        const result = resolveEngineTelemetry(cap.id, serverMap);
        if (result) collected[cap.id] = result;
      }
      finalizeSequence(token, collected, executedAt, telemetrySource, true);
      return;
    }

    for (const cap of orderedCapabilities) {
      if (runTokenRef.current !== token) return;
      setActiveEngineId(cap.id);
      await new Promise((resolve) => setTimeout(resolve, 48));
      if (runTokenRef.current !== token) return;
      const result = resolveEngineTelemetry(cap.id, serverMap);
      if (!result) continue;
      collected[cap.id] = result;
      setLiveTelemetry((prev) => ({ ...prev, [cap.id]: result }));
    }

    finalizeSequence(token, collected, executedAt, telemetrySource, false);
  }

  async function handleRunRealtimePipeline() {
    const validationError = validatePipelineInputs(campaignDraft, roe.script, locale);
    if (validationError) {
      setRunError(validationError);
      return;
    }

    const token = runTokenRef.current + 1;
    runTokenRef.current = token;
    setIsPipelineRunning(true);
    setLiveTelemetry({});
    setRunError(null);
    setReceipt(null);

    const outcome = await fetchRealtimePipelineTelemetry(roe, orderedCapabilities, locale);
    if (runTokenRef.current !== token) return;
    if (!outcome.ok) {
      setRunError(outcome.error);
      setIsPipelineRunning(false);
      return;
    }
    await commitSequence(token, outcome.serverMap, outcome.executedAt, outcome.telemetrySource);
  }

  async function handleRunLocalBrowserCheck() {
    const token = runTokenRef.current + 1;
    runTokenRef.current = token;
    setIsPipelineRunning(true);
    setLiveTelemetry({});
    setRunError(null);
    setReceipt(null);
    await commitSequence(token, null, new Date().toISOString(), 'default_sample');
  }

  const inspectedCapability = useMemo(
    () => buildInspectedCapability(selected, liveTelemetry),
    [selected, liveTelemetry],
  );

  const completedCount = Object.keys(liveTelemetry).length;

  return (
    <section
      aria-label={pickLocale(locale, 'Nhà máy 39 động cơ AI realtime', '39-Engine Live AI Mission Control')}
      className="md3-surface-card space-y-4 p-4 sm:p-6"
    >
      <CommandPaletteHeader
        locale={locale}
        isPipelineRunning={isPipelineRunning}
        completedCount={completedCount}
        totalCount={orderedCapabilities.length}
        receipt={receipt}
        query={query}
        viewMode={viewMode}
        onRunRealtime={() => void handleRunRealtimePipeline()}
        onQueryChange={setQuery}
        onViewModeChange={setViewMode}
      />

      <OpcCommanderRoeBar
        locale={locale}
        value={roe}
        disabled={isPipelineRunning}
        onChange={setRoe}
      />

      <CommandPaletteBody
        locale={locale}
        runError={runError}
        viewMode={viewMode}
        stages={stages}
        matchedIds={matchedIds}
        filtered={filtered}
        selected={selected}
        activeEngineId={activeEngineId}
        liveTelemetry={liveTelemetry}
        receipt={receipt}
        inspectedCapability={inspectedCapability}
        onRunLocalBrowserCheck={() => void handleRunLocalBrowserCheck()}
        onSelectEngine={setSelected}
        onCloseInspector={() => setSelected(null)}
      />
    </section>
  );
}
