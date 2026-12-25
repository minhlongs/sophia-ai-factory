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

import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Plug, Terminal } from 'lucide-react';
import {
  MCP_CLIENT_OPTIONS,
  buildMcpClientConfigSnippet,
  type McpClientId,
} from '@/tree/mcp-video-agent';
import { buildClaudeCodeCliAddCommands } from '@/tree/mcp-video-agent/mcp-inspiration-gallery';

export interface McpClientConfigCardProps {
  readonly locale: 'vi' | 'en';
  readonly endpointUrl: string;
  readonly mintedKey: string | null;
  readonly activeApiKeyCount?: number;
}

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

export function McpClientConfigCard({
  locale,
  endpointUrl,
  mintedKey,
  activeApiKeyCount = 0,
}: McpClientConfigCardProps) {
  const isVi = locale === 'vi';
  const [manualExpanded, setManualExpanded] = useState<boolean | null>(null);
  const [activeClient, setActiveClient] = useState<McpClientId>('claude_code');
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [copiedCli, setCopiedCli] = useState(false);
  const [cliCopyError, setCliCopyError] = useState(false);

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

  const handleCopyConfig = async () => {
    setCopyError(false);
    const ok = await copyTextToClipboard(configSnippet);
    if (!ok) {
      setCopyError(true);
      return;
    }
    setCopiedConfig(true);
    window.setTimeout(() => setCopiedConfig(false), 2000);
  };

  const handleCopyCli = async () => {
    setCliCopyError(false);
    const ok = await copyTextToClipboard(claudeCliCommands);
    if (!ok) {
      setCliCopyError(true);
      return;
    }
    setCopiedCli(true);
    window.setTimeout(() => setCopiedCli(false), 2000);
  };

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
          <ClientTabsHeader
            isVi={isVi}
            activeClient={activeClient}
            copiedConfig={copiedConfig}
            onSelectClient={setActiveClient}
            onCopyConfig={() => void handleCopyConfig()}
          />

          <p className="text-xs leading-relaxed text-muted-foreground">
            {isVi ? clientMeta.configPathHintVi : clientMeta.configPathHintEn}
          </p>

          {activeClient === 'claude_code' && (
            <ClaudeCodeCliBox
              isVi={isVi}
              claudeCliCommands={claudeCliCommands}
              copiedCli={copiedCli}
              cliCopyError={cliCopyError}
              onCopyCli={() => void handleCopyCli()}
            />
          )}

          {copyError && (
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
