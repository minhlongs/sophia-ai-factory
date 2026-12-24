/**
 * MCP Client Config Tabs Card (Claude Code · Claude Desktop · Cursor · OpenClaw)
 *
 * Strictly uses Zen Design OS semantic tokens (zero hardcoded hex colors)
 * and WCAG 2.2 AA >= 44px touch targets.
 *
 * @module components/video-studio/agentic-mcp-gallery/mcp-client-config-card
 */

'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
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
}

export function McpClientConfigCard({
  locale,
  endpointUrl,
  mintedKey,
}: McpClientConfigCardProps) {
  const isVi = locale === 'vi';
  const [activeClient, setActiveClient] = useState<McpClientId>('claude_code');
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [copiedCli, setCopiedCli] = useState(false);
  const [cliCopyError, setCliCopyError] = useState(false);

  const clientMeta = useMemo(
    () =>
      MCP_CLIENT_OPTIONS.find((item) => item.id === activeClient) ??
      MCP_CLIENT_OPTIONS[0]!,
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
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setCopyError(true);
        return;
      }
      await navigator.clipboard.writeText(configSnippet);
      setCopiedConfig(true);
      window.setTimeout(() => setCopiedConfig(false), 2000);
    } catch {
      setCopyError(true);
    }
  };

  const handleCopyCli = async () => {
    setCliCopyError(false);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setCliCopyError(true);
        return;
      }
      await navigator.clipboard.writeText(claudeCliCommands);
      setCopiedCli(true);
      window.setTimeout(() => setCopiedCli(false), 2000);
    } catch {
      setCliCopyError(true);
    }
  };

  return (
    <div className="space-y-3 pt-2 border-t border-border">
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
                onClick={() => setActiveClient(client.id)}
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
          onClick={() => void handleCopyConfig()}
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

      <p className="text-xs leading-relaxed text-muted-foreground">
        {isVi ? clientMeta.configPathHintVi : clientMeta.configPathHintEn}
      </p>

      {activeClient === 'claude_code' && (
        <div
          data-testid="claude-code-cli-commands-box"
          className="space-y-2 rounded-xl border border-primary/30 bg-card p-3.5"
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
              onClick={() => void handleCopyCli()}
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
          <pre className="overflow-x-auto rounded-lg border border-border bg-muted p-3 font-mono text-xs leading-relaxed text-foreground">
            {claudeCliCommands}
          </pre>
        </div>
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
  );
}
