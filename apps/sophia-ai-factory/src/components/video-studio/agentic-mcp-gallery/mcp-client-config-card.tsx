/**
 * Zone 5: Collapsible 1-Time MCP Client Connection Setup Drawer
 * (Claude Code · Claude Desktop · Cursor · OpenClaw)
 *
 * Expanded by default when `activeApiKeyCount === 0` or `mintedKey !== null`,
 * and toggleable via a >= 44px button. Uses `MCP_CLIENT_OPTIONS` and
 * `buildClaudeCodeCliAddCommands` (never hardcodes private local paths).
 *
 * Strictly uses Zen Design OS semantic tokens (zero hardcoded hex colors)
 * and WCAG 2.2 AA >= 44px touch targets.
 *
 * @module components/video-studio/agentic-mcp-gallery/mcp-client-config-card
 */

'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Download, Plug, Terminal } from 'lucide-react';
import {
  MCP_CLIENT_OPTIONS,
  buildClaudeCodeCliAddCommands,
  buildMcpClientConfigSnippet,
  buildZaiNativeCockpitCommands,
  type McpClientId,
} from '@/tree/mcp-video-agent';
import { buildZaiMasterSelfInstallCommands } from '@/tree/mcp-video-agent/mcp-inspiration-gallery';

export interface McpClientConfigCardProps {
  readonly locale: 'vi' | 'en';
  readonly endpointUrl: string;
  readonly mintedKey: string | null;
  readonly activeApiKeyCount?: number;
  readonly operatorHandle?: string;
  readonly isMasterTier?: boolean;
}

const ONBOARDING_STEPS: readonly {
  readonly step: string;
  readonly labelVi: string;
  readonly labelEn: string;
}[] = [
  { step: '1', labelVi: '1. Cài đặt BYOK (fal.ai)', labelEn: '1. Set Up BYOK (fal.ai)' },
  { step: '2', labelVi: '2. Tạo Khóa MCP API Key', labelEn: '2. Mint MCP API Key' },
  {
    step: '3',
    labelVi: '3. Chạy 1-Click Cài ZAi (hoặc Cloud MCP 30s)',
    labelEn: '3. Run 1-Click ZAi Install (or 30s Cloud MCP)',
  },
  {
    step: '4',
    labelVi: '4. Mở War-Room & Bấm Option+A Duyệt Exit-7',
    labelEn: '4. Open War-Room & Press Option+A (Exit-7)',
  },
];

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      return false;
    }
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function SelfOnboardingQuickStrip({ isVi }: { readonly isVi: boolean }) {
  return (
    <div
      data-testid="zai-self-onboarding-quick-strip"
      className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-3.5"
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {ONBOARDING_STEPS.map((item) => (
          <div
            key={item.step}
            className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium leading-relaxed text-foreground"
          >
            {isVi ? item.labelVi : item.labelEn}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-card/80 px-3 py-2 text-xs leading-relaxed">
          <span className="font-bold text-foreground">
            {isVi ? 'Lộ Trình A · 30s Cloud MCP' : 'Track A · 30s Cloud MCP'}
          </span>{' '}
          <span className="text-muted-foreground">
            {isVi
              ? '(Mac/Windows, 0 cài đặt cục bộ — dán JSON/CLI vào Claude Code, Cursor hoặc Claude Desktop).'
              : '(Mac/Windows, zero local install — paste JSON/CLI into Claude Code, Cursor, or Claude Desktop).'}
          </span>
        </div>
        <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs leading-relaxed">
          <span className="font-bold text-foreground">
            {isVi ? 'Lộ Trình B · macOS Single-Screen War-Room' : 'Track B · macOS Single-Screen War-Room'}
          </span>{' '}
          <span className="text-muted-foreground">
            {isVi
              ? '(~/.zai/bin/zai cockpit · Radar 10Hz + Option+A duyệt Exit-7).'
              : '(~/.zai/bin/zai cockpit · 10Hz Radar + Option+A Exit-7 approval).'}
          </span>
        </div>
      </div>
    </div>
  );
}

function ZaiMasterSelfInstallBox({
  isVi,
  isMasterTier,
  installCommands,
  copiedInstall,
  installCopyError,
  onCopyInstall,
}: {
  readonly isVi: boolean;
  readonly isMasterTier: boolean;
  readonly installCommands: string;
  readonly copiedInstall: boolean;
  readonly installCopyError: boolean;
  readonly onCopyInstall: () => void;
}) {
  return (
    <div
      data-testid="zai-master-self-install-box"
      className="space-y-2 rounded-xl border border-primary/40 bg-primary/5 p-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="max-w-2xl space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold leading-relaxed text-foreground">
            <Download className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              {isVi
                ? 'Lộ Trình B · Cài Đặt 1-Click MASTER ZAi CLI & Mở War-Room (macOS)'
                : 'Track B · 1-Click MASTER ZAi CLI Self-Install & War-Room Launch (macOS)'}
            </span>
            {isMasterTier && (
              <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">
                MASTER
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {isVi
              ? 'Tạo khóa MCP API Key 1 lần phía trên, bấm Sao chép rồi dán thẳng vào Terminal.app để tự cài ~/.zai/bin/zai và mở War-Room 1 màn hình đúng hồ sơ của bạn.'
              : 'Mint an MCP API key once above, click Copy, and paste straight into Terminal.app to install ~/.zai/bin/zai and launch your personalized Single-Screen War-Room.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCopyInstall}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-primary/40 bg-primary px-3.5 py-2 text-xs font-bold leading-relaxed text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {copiedInstall ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Đã sao chép lệnh cài ZAi' : 'Install Command Copied'}
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Sao chép lệnh cài ZAi 1-Click' : 'Copy 1-Click ZAi Install'}
            </>
          )}
        </button>
      </div>
      {installCopyError && (
        <p role="alert" className="text-xs font-medium leading-relaxed text-destructive">
          {isVi
            ? 'Không thể truy cập clipboard — hãy bôi đen và sao chép thủ công lệnh cài đặt ZAi bên dưới.'
            : 'Clipboard unavailable — please select and copy the ZAi install commands below manually.'}
        </p>
      )}
      <pre className="overflow-x-auto rounded-lg border border-border bg-card p-3 font-mono text-xs leading-relaxed text-foreground">
        {installCommands}
      </pre>
    </div>
  );
}

function ZaiNativeCockpitBox({
  isVi,
  cockpitCommands,
  copiedCockpit,
  cockpitCopyError,
  onCopyCockpit,
}: {
  readonly isVi: boolean;
  readonly cockpitCommands: string;
  readonly copiedCockpit: boolean;
  readonly cockpitCopyError: boolean;
  readonly onCopyCockpit: () => void;
}) {
  return (
    <div
      data-testid="zai-native-cockpit-commands-box"
      className="space-y-2 rounded-xl border border-primary/30 bg-muted/50 p-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold leading-relaxed text-foreground">
            <Terminal className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              {isVi
                ? 'Buồng Lái Native macOS Terminal.app (Cô Lập Harness · Live HUD 10Hz)'
                : 'macOS Native Terminal.app Cockpit (Hermetic Sandbox · 10Hz Live HUD)'}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {isVi
              ? 'Mặc định bật cửa sổ Terminal.app riêng biệt (/bin/zsh -f), tách biệt 100% khỏi mọi harness khác theo từng hồ sơ (--profile) và chiếu trực tiếp tiến độ 4K UHD + chi phí BYOK theo thời gian thực.'
              : 'Opens a dedicated macOS Terminal.app window (/bin/zsh -f) isolated per operator (--profile) from all other harnesses, streaming real-time 4K UHD render & BYOK spend telemetry at 10Hz.'}
          </p>
          <p className="text-xs font-medium leading-relaxed text-primary">
            {isVi
              ? 'Phím tắt War-Room: Click Pane · Option+←/→ · Option+A Duyệt Exit-7 · Option+Q Thoát'
              : 'War-Room Shortcuts: Click Pane · Option+←/→ · Option+A Approve Exit-7 · Option+Q Quit'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCopyCockpit}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-border bg-secondary px-3.5 py-2 text-xs font-bold leading-relaxed text-secondary-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
        >
          {copiedCockpit ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Đã sao chép lệnh Buồng lái' : 'Cockpit Command Copied'}
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Sao chép lệnh Buồng lái ZAi' : 'Copy ZAi Cockpit Command'}
            </>
          )}
        </button>
      </div>
      {cockpitCopyError && (
        <p role="alert" className="text-xs font-medium leading-relaxed text-destructive">
          {isVi
            ? 'Không thể truy cập clipboard — hãy bôi đen và sao chép thủ công lệnh Buồng lái bên dưới.'
            : 'Clipboard unavailable — please select and copy the cockpit commands below manually.'}
        </p>
      )}
      <pre className="overflow-x-auto rounded-lg border border-border bg-card p-3 font-mono text-xs leading-relaxed text-foreground">
        {cockpitCommands}
      </pre>
    </div>
  );
}

function ClaudeCodeCliBox({
  isVi,
  claudeCliCommands,
  copiedCli,
  cliCopyError,
  onCopyCli,
}: {
  readonly isVi: boolean;
  readonly claudeCliCommands: string;
  readonly copiedCli: boolean;
  readonly cliCopyError: boolean;
  readonly onCopyCli: () => void;
}) {
  return (
    <div
      data-testid="claude-code-cli-commands-box"
      className="space-y-2 rounded-xl border border-primary/30 bg-muted/50 p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <Terminal className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>
            {isVi
              ? 'Lệnh Terminal 1-Click (Sophia Cloud HTTP + ZAi Local CLI)'
              : '1-Click Terminal Setup (Sophia Cloud HTTP + ZAi Local CLI)'}
          </span>
        </div>
        <button
          type="button"
          onClick={onCopyCli}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-secondary px-3.5 py-2 text-xs font-bold text-secondary-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
        >
          {copiedCli ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Đã sao chép lệnh CLI' : 'CLI Commands Copied'}
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Sao chép lệnh claude mcp add' : 'Copy claude mcp add'}
            </>
          )}
        </button>
      </div>
      {cliCopyError && (
        <p role="alert" className="text-xs font-medium leading-relaxed text-destructive">
          {isVi
            ? 'Không thể truy cập clipboard — hãy bôi đen và sao chép thủ công lệnh terminal bên dưới.'
            : 'Clipboard unavailable — please select and copy the terminal commands below manually.'}
        </p>
      )}
      <pre className="overflow-x-auto rounded-lg border border-border bg-card p-3 font-mono text-xs leading-relaxed text-foreground">
        {claudeCliCommands}
      </pre>
    </div>
  );
}

function ClientTabsHeader({
  isVi,
  activeClient,
  copiedConfig,
  onSelectClient,
  onCopyConfig,
}: {
  readonly isVi: boolean;
  readonly activeClient: McpClientId;
  readonly copiedConfig: boolean;
  readonly onSelectClient: (id: McpClientId) => void;
  readonly onCopyConfig: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div
        role="tablist"
        aria-label={isVi ? 'Chọn MCP Client' : 'Select MCP Client'}
        className="inline-flex flex-wrap gap-1.5 rounded-xl border border-border bg-muted/50 p-1"
      >
        {MCP_CLIENT_OPTIONS.map((client) => {
          const selected = client.id === activeClient;
          return (
            <button
              key={client.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelectClient(client.id)}
              className={`inline-flex min-h-[44px] items-center rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                selected
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-card'
              }`}
            >
              {client.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onCopyConfig}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
      >
        {copiedConfig ? (
          <>
            <Check className="h-4 w-4" aria-hidden="true" />
            {isVi ? 'Đã sao chép cấu hình' : 'Config Copied'}
          </>
        ) : (
          <>
            <Copy className="h-4 w-4" aria-hidden="true" />
            {isVi ? 'Sao chép cấu hình JSON' : 'Copy JSON Config'}
          </>
        )}
      </button>
    </div>
  );
}

function useCopyFeedback() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const timersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timerId of Object.values(timers)) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const copy = async (key: string, text: string) => {
    setErrorKey((prev) => (prev === key ? null : prev));
    const prevTimer = timersRef.current[key];
    if (prevTimer !== undefined) {
      window.clearTimeout(prevTimer);
      delete timersRef.current[key];
    }
    const ok = await copyTextToClipboard(text);
    if (!ok) {
      setCopiedKey((prev) => (prev === key ? null : prev));
      setErrorKey(key);
      return;
    }
    setCopiedKey(key);
    timersRef.current[key] = window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
      delete timersRef.current[key];
    }, 2000);
  };

  return { copiedKey, errorKey, copy };
}

export function McpClientConfigCard({
  locale,
  endpointUrl,
  mintedKey,
  activeApiKeyCount = 0,
  operatorHandle,
  isMasterTier = false,
}: McpClientConfigCardProps) {
  const isVi = locale === 'vi';
  const [manualExpanded, setManualExpanded] = useState<boolean | null>(null);
  const [activeClient, setActiveClient] = useState<McpClientId>('claude_code');
  const { copiedKey, errorKey, copy } = useCopyFeedback();

  const isExpanded = manualExpanded ?? (activeApiKeyCount === 0 || mintedKey !== null);

  const clientMeta = useMemo(
    () => MCP_CLIENT_OPTIONS.find((item) => item.id === activeClient) ?? MCP_CLIENT_OPTIONS[0]!,
    [activeClient],
  );

  const configSnippet = useMemo(
    () => buildMcpClientConfigSnippet(activeClient, mintedKey ?? undefined, endpointUrl),
    [activeClient, mintedKey, endpointUrl],
  );

  const claudeCliCommands = useMemo(
    () => buildClaudeCodeCliAddCommands(mintedKey ?? undefined, endpointUrl),
    [mintedKey, endpointUrl],
  );

  const masterSelfInstallCommands = useMemo(
    () => buildZaiMasterSelfInstallCommands(mintedKey ?? undefined, endpointUrl, operatorHandle),
    [mintedKey, endpointUrl, operatorHandle],
  );

  const nativeCockpitCommands = useMemo(
    () => buildZaiNativeCockpitCommands(operatorHandle),
    [operatorHandle],
  );

  return (
    <section
      data-testid="mcp-client-connection-drawer"
      aria-labelledby="mcp-client-drawer-heading"
      className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Plug className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 id="mcp-client-drawer-heading" className="text-base font-bold text-foreground">
              {isVi
                ? 'Vùng 5 · Cài Đặt Kết Nối Client MCP 1 Lần (Claude Code · Desktop · Cursor · OpenClaw)'
                : 'Zone 5 · 1-Time MCP Client Connection Setup (Claude Code · Desktop · Cursor · OpenClaw)'}
            </h3>
          </div>
          <p className="text-xs text-muted-foreground">
            {isVi
              ? 'Chỉ cần cấu hình một lần duy nhất để Agent điều phối toàn bộ 18 công cụ Sophia MCP.'
              : 'Configure once so your coding or desktop agent can orchestrate all 18 Sophia MCP tools.'}
          </p>
        </div>

        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setManualExpanded(!isExpanded)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-muted/50 px-4 py-2 text-xs font-bold text-foreground transition-colors hover:bg-muted"
        >
          {isExpanded ? (
            <>
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Thu gọn cấu hình kết nối' : 'Hide Connection Setup'}
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
              {isVi ? 'Mở cấu hình kết nối MCP' : 'Show MCP Connection Setup'}
            </>
          )}
        </button>
      </div>

      {isExpanded && (
        <div className="space-y-3 pt-3 border-t border-border">
          <SelfOnboardingQuickStrip isVi={isVi} />

          <ZaiMasterSelfInstallBox
            isVi={isVi}
            isMasterTier={isMasterTier}
            installCommands={masterSelfInstallCommands}
            copiedInstall={copiedKey === 'install'}
            installCopyError={errorKey === 'install'}
            onCopyInstall={() => void copy('install', masterSelfInstallCommands)}
          />

          <ZaiNativeCockpitBox
            isVi={isVi}
            cockpitCommands={nativeCockpitCommands}
            copiedCockpit={copiedKey === 'cockpit'}
            cockpitCopyError={errorKey === 'cockpit'}
            onCopyCockpit={() => void copy('cockpit', nativeCockpitCommands)}
          />

          <ClientTabsHeader
            isVi={isVi}
            activeClient={activeClient}
            copiedConfig={copiedKey === 'config'}
            onSelectClient={setActiveClient}
            onCopyConfig={() => void copy('config', configSnippet)}
          />

          <p className="text-xs leading-relaxed text-muted-foreground">
            {isVi ? clientMeta.configPathHintVi : clientMeta.configPathHintEn}
          </p>

          {activeClient === 'claude_code' && (
            <ClaudeCodeCliBox
              isVi={isVi}
              claudeCliCommands={claudeCliCommands}
              copiedCli={copiedKey === 'cli'}
              cliCopyError={errorKey === 'cli'}
              onCopyCli={() => void copy('cli', claudeCliCommands)}
            />
          )}

          {errorKey === 'config' && (
            <p role="alert" className="text-xs font-medium leading-relaxed text-destructive">
              {isVi
                ? 'Không thể truy cập clipboard — hãy bôi đen và sao chép thủ công đoạn JSON bên dưới.'
                : 'Clipboard unavailable — please select and copy the JSON snippet below manually.'}
            </p>
          )}

          <pre className="overflow-x-auto rounded-xl border border-border bg-muted p-4 font-mono text-xs leading-relaxed text-foreground">
            {configSnippet}
          </pre>
        </div>
      )}
    </section>
  );
}
