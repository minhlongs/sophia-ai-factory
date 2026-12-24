/**
 * Agentic Workflows: Video API + MCP Server + Inspiration Gallery Panel
 *
 * Zen Design OS V2.1.0 (`DS-MKT-01`, semantic tokens only, zero raw hex):
 * - 1-Click MCP API Key minting (`POST /api/v1/api-keys`) with 4-state async UX
 * - Multi-client MCP JSON snippet tabs (Claude Code, Claude Desktop, Cursor, OpenClaw)
 * - 6 Curated Bilingual Inspiration Gallery Cards
 *
 * @module components/video-studio/agentic-mcp-gallery/agentic-mcp-workflows-panel
 */

'use client';

import React, { useState } from 'react';
import { Check, Copy, KeyRound, Loader2, ShieldCheck, Terminal } from 'lucide-react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import { MCP_ENDPOINT_URL } from '@/tree/mcp-video-agent';
import { McpClientConfigCard } from './mcp-client-config-card';
import { McpInspirationGalleryGrid } from './mcp-inspiration-gallery-grid';

export interface AgenticMcpWorkflowsPanelProps {
  readonly locale: 'vi' | 'en';
  readonly endpointUrl?: string;
}

type MintState = 'idle' | 'loading' | 'success' | 'error';

export function AgenticMcpWorkflowsPanel({
  locale,
  endpointUrl = MCP_ENDPOINT_URL,
}: AgenticMcpWorkflowsPanelProps) {
  const isVi = locale === 'vi';
  const [mintState, setMintState] = useState<MintState>('idle');
  const [mintedKey, setMintedKey] = useState<string | null>(null);
  const [mintError, setMintError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [keyCopyError, setKeyCopyError] = useState(false);

  const handleCreateApiKey = async () => {
    setMintState('loading');
    setMintError(null);
    setKeyCopyError(false);

    try {
      const response = await fetch('/api/v1/api-keys', {
        method: 'POST',
        headers: {
          ...getCsrfHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Sophia Video MCP Agent',
          permissions: ['video:read', 'video:write'],
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { fullKey?: string; error?: string; message?: string }
        | null;

      if (!response.ok || !payload?.fullKey) {
        setMintState('error');
        setMintError(
          payload?.message ??
            payload?.error ??
            (isVi
              ? 'Không thể tạo khóa MCP API Key. Vui lòng thử lại.'
              : 'Unable to create MCP API key. Please try again.'),
        );
        return;
      }

      setMintedKey(payload.fullKey);
      setMintState('success');
    } catch {
      setMintState('error');
      setMintError(
        isVi
          ? 'Lỗi kết nối mạng khi tạo khóa MCP API Key.'
          : 'Network error while creating MCP API key.',
      );
    }
  };

  const handleCopyMintedKey = async () => {
    if (!mintedKey) return;
    setKeyCopyError(false);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setKeyCopyError(true);
        return;
      }
      await navigator.clipboard.writeText(mintedKey);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      setKeyCopyError(true);
    }
  };

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
              MCP 2025-03-26 · Streamable HTTP
            </span>
            <h2 className="text-xl font-bold text-foreground">
              {isVi
                ? 'Agentic Workflows: Video API & Máy Chủ MCP Sophia'
                : 'Agentic Workflows: Sophia Video API & MCP Server'}
            </h2>
            <p className="max-w-2xl text-sm text-muted-foreground">
              {isVi
                ? 'Kết nối Claude Code, Claude Desktop, Cursor hoặc OpenClaw trực tiếp tới xưởng Video & ZAi Affiliate bằng khóa Bearer API Key riêng của bạn.'
                : 'Connect Claude Code, Claude Desktop, Cursor, or OpenClaw directly to Sophia’s Video & ZAi Affiliate factory using your scoped Bearer API key.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleCreateApiKey()}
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
                onClick={() => void handleCopyMintedKey()}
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
        )}

        {mintState === 'error' && mintError && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
          >
            {mintError}
          </div>
        )}

        <McpClientConfigCard
          locale={locale}
          endpointUrl={endpointUrl}
          mintedKey={mintedKey}
        />
      </section>

      <McpInspirationGalleryGrid locale={locale} />
    </div>
  );
}
