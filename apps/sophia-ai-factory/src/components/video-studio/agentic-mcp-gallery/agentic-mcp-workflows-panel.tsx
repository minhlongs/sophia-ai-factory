/**
 * Flagship 5-Zone ZAi Sovereign Command Cockpit (`/zai-atoz & 18 MCP`)
 *
 * Zen Design OS V2.1.0 (`DS-MKT-01`, semantic tokens only, zero raw hex):
 * - Zone 1: Sovereign Readiness HUD + 4-state MCP API Key minting
 * - Zone 2: `/zai-atoz` Mission Synthesizer + Direct-Brand Veto Shield + BYOK Calculator
 * - Zone 3: Interactive 3-Gate + Exit-7 Money-Protection Blueprint Strip
 * - Zone 4: Sovereign 18-Tool MCP Matrix + 7 Curated Inspiration Recipes
 * - Zone 5: Collapsible 1-Time MCP Client Connection Setup Drawer
 *
 * @module components/video-studio/agentic-mcp-gallery/agentic-mcp-workflows-panel
 */

'use client';

import React, { useMemo, useState } from 'react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import { MCP_ENDPOINT_URL } from '@/tree/mcp-video-agent';
import {
  buildDefaultCockpitSnapshot,
  type ZaiSovereignCockpitSnapshot,
} from './cockpit-types';
import {
  ZaiSovereignReadinessHud,
  type ApiKeyMintState,
} from './zai-sovereign-readiness-hud';
import { ZaiCarQuickDriveStrip } from './zai-car-quick-drive-strip';
import { ZaiAtozMissionSynthesizer } from './zai-atoz-mission-synthesizer';
import { ZaiThreeGateBlueprintStrip } from './zai-three-gate-blueprint-strip';
import { ZaiSovereign18ToolsMatrix } from './zai-sovereign-18-tools-matrix';
import { McpInspirationGalleryGrid } from './mcp-inspiration-gallery-grid';
import { McpClientConfigCard } from './mcp-client-config-card';

export interface AgenticMcpWorkflowsPanelProps {
  readonly locale: 'vi' | 'en';
  readonly endpointUrl?: string;
  readonly userTier?: string;
  readonly cockpitSnapshot?: ZaiSovereignCockpitSnapshot;
  readonly onOpenFlowNle?: () => void;
}

export function AgenticMcpWorkflowsPanel({
  locale,
  endpointUrl = MCP_ENDPOINT_URL,
  userTier,
  cockpitSnapshot,
  onOpenFlowNle,
}: AgenticMcpWorkflowsPanelProps) {
  const isVi = locale === 'vi';
  const [mintState, setMintState] = useState<ApiKeyMintState>('idle');
  const [mintedKey, setMintedKey] = useState<string | null>(null);
  const [mintError, setMintError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [keyCopyError, setKeyCopyError] = useState(false);

  const effectiveSnapshot = useMemo(
    () => cockpitSnapshot ?? buildDefaultCockpitSnapshot(userTier),
    [cockpitSnapshot, userTier],
  );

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
    <div data-testid="zai-sovereign-command-cockpit" className="space-y-6">
      <ZaiSovereignReadinessHud
        locale={locale}
        snapshot={effectiveSnapshot}
        mintState={mintState}
        mintedKey={mintedKey}
        mintError={mintError}
        copiedKey={copiedKey}
        keyCopyError={keyCopyError}
        onCreateApiKey={() => void handleCreateApiKey()}
        onCopyMintedKey={() => void handleCopyMintedKey()}
      />

      <ZaiCarQuickDriveStrip locale={locale} />

      <McpClientConfigCard
        locale={locale}
        endpointUrl={endpointUrl}
        mintedKey={mintedKey}
        activeApiKeyCount={effectiveSnapshot.activeApiKeyCount}
        operatorHandle={effectiveSnapshot.operatorHandle}
        isMasterTier={effectiveSnapshot.isMasterUnlocked}
      />

      <ZaiAtozMissionSynthesizer
        locale={locale}
        deals={effectiveSnapshot.selectableDeals}
        onOpenFlowNle={onOpenFlowNle}
      />

      <div
        data-testid="zai-under-the-hood-header"
        className="rounded-xl border border-border bg-muted/40 px-4 py-3"
      >
        <p className="font-sans text-xs font-semibold text-foreground sm:text-sm">
          {isVi
            ? '🔧 Nắp Ca-pô Kỹ Thuật Tự Động (3 Cổng Bảo Vệ Ví & 18 Động Cơ Cloud MCP)'
            : '🔧 Under-the-Hood Automation (3 Wallet-Protection Gates & 18 Cloud MCP Engines)'}
        </p>
        <p className="font-sans text-xs text-muted-foreground">
          {isVi
            ? 'Tài xế AI tự động phối hợp các động cơ bên dưới — người vận hành không cần gọi thủ công.'
            : 'Your AI chauffeur orchestrates these engines automatically — operators never need to invoke them by hand.'}
        </p>
      </div>

      <ZaiThreeGateBlueprintStrip locale={locale} />

      <ZaiSovereign18ToolsMatrix locale={locale} />

      <McpInspirationGalleryGrid locale={locale} />
    </div>
  );
}
