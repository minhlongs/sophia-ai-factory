// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import { GuideClaudeCodeZaiPlaybook } from '../guide-claude-code-zai-playbook';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

describe('GuideClaudeCodeZaiPlaybook (VIP MASTER Claude Code x ZAi CLI Playbook)', () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  it.each(['vi', 'en'] as const)(
    'renders all 5 VIP MASTER steps, CLI commands, and Direct-Brand Zero-Payout messaging (%s)',
    (locale) => {
      const { container } = render(<GuideClaudeCodeZaiPlaybook locale={locale} />);
      const text = container.textContent ?? '';

      expect(screen.getByTestId('guide-claude-code-zai-playbook')).toBeTruthy();
      expect(screen.getByTestId('playbook-step-1-setup')).toBeTruthy();
      expect(screen.getByTestId('playbook-step-2-scan')).toBeTruthy();
      expect(screen.getByTestId('playbook-step-3-approval')).toBeTruthy();
      expect(screen.getByTestId('playbook-step-4-handoff')).toBeTruthy();
      expect(screen.getByTestId('playbook-step-5-reconcile')).toBeTruthy();

      // Step 1: Dual-Track Setup (Track 1 Apache-2.0 OSS BYOC + Track 2 Turnkey Handover)
      expect(text).not.toContain('apps/zen-affiliate-intelligence');
      expect(text).not.toContain('cd apps/zen-affiliate-intelligence');
      expect(text).toContain('git clone https://github.com/minhlongs/sophia-ai-factory.git');
      expect(text).toContain('BasicLocalStrategy');
      expect(text).toContain('FAL_KEY');
      expect(text).toContain('ZAI_MCP_ENDPOINT');
      expect(text).toContain('ZAI_MCP_KEY');
      expect(text).toContain('RemoteZAiMcpAdapter');
      expect(text).toContain('4500ms');
      expect(text).toContain('curl -fsSL https://aff.mekongmind.com/api/zai/install -H "Authorization: Bearer YOUR_SOPHIA_API_KEY" | bash');
      expect(text).toContain('ZAI_SOPHIA_API_KEY');
      expect(text).toContain('OPENROUTER_API_KEY');
      expect(text).toContain('brew install node ffmpeg tmux');
      expect(text).toContain('chmod 600 ~/.zai/.env');
      expect(text).toContain('claude mcp add --transport http sophia-video-affiliate');
      expect(text).toContain('ZAI_MCP_TOOLS_PROFILE=core claude mcp add --transport stdio zai-local -- ~/.zai/bin/zai mcp');
      expect(text).toContain('~/.zai/bin/zai cockpit --profile <your_handle>');
      expect(text).not.toContain('--profile alexnguyen');
      expect(text).toContain('/bin/zsh -f');
      expect(text).toContain('SANDBOX:HERMETIC');
      expect(text).toContain('Option+A');
      expect(text).toContain('Option+←/→');
      expect(text).toContain('Option+Q');
      expect(text).toContain('Option+C');
      expect(text).toContain('Option+M');
      expect(text).toContain('Fn+Option');
      expect(text).toContain('Cmd+V');
      expect(text).toContain('10Hz');
      expect(text).toContain('12-Core');

      // Step 2: Direct-Brand Scan, Deals & Buyer-Intent GEO Traffic
      expect(text).toContain('zai scan --direct-only');
      expect(text).toContain('zai deals list');
      expect(text).toContain('zai deals inspect');
      expect(text).toContain('zai deals compare');
      expect(text).toContain('zai traffic matrix --target');
      expect(text).toContain('zai traffic urls --target');
      expect(text).toContain('zai traffic top');
      expect(text).toContain('firstpromoter');
      expect(text).toContain('rewardful');
      expect(text).toContain('tolt');
      expect(text).toContain('promotekit');

      // Step 3: zai atoz, CRM, 8-Agent Harness, 5-Phase NDJSON Orchestrate & Exit-7 Approval Gate
      expect(text).toContain('zai atoz');
      expect(text).toContain('zai crm draft');
      expect(text).toContain('zai agent run --adapter claude_cli');
      expect(text).toContain('zai orchestrate run');
      expect(text).toContain('zai approve');
      expect(text).toContain('humanApprovalProof');
      expect(text).toContain('terminal_human_only');
      expect(text).toContain('VACUUM INTO');
      expect(text).toContain('riskToken');
      expect(text).toContain(`${COUNTS.zaiLocalMcpTools} Local MCP`);
      expect(text).toContain(`${COUNTS.sophiaCloudMcpTools} Sophia Cloud MCP`);
      expect(text).toContain(`${COUNTS.dualTotalMcpTools} MCP`);
      expect(text).toContain(`${COUNTS.zaiCliTopCommands} CLI`);
      expect(text).not.toContain('29 CLI');
      expect(text).not.toContain('48 Dual MCP');
      expect(text).toContain('zai_compile_buyer_intent_geo');
      expect(text).toContain('zai_sentinel_audit_safety');
      expect(text).toContain('zai sentinel sweep');
      expect(text).toContain('95.5%');

      // Step 4: Wave 28-36 Post/Mastering + 1-Click Handoff -> 1-Long 16:9 + 3-Short 9:16 + HyperFrames 60fps + GEO Hub
      expect(text).toContain('zai mkt budget-calc');
      expect(text).toContain('zai mkt reel-fx');
      expect(text).toContain('zai mkt verify-delivery');
      expect(text).toContain('-14 LUFS / -1.0 dBTP');
      expect(text).toContain('zai mkt yt-studio');
      expect(text).toContain('zai mkt geo-guard');
      expect(text).toContain('zai handoff push-sophia');
      expect(text).toContain('sophia_ingest_zai_handoff');
      expect(text).toContain('HyperFrames 60fps');
      expect(text).toContain('16:9');
      expect(text).toContain('9:16');
      expect(text).toContain('/review');
      expect(text).toContain('/compare');
      expect(text).toContain('/best');
      expect(text).toContain('/deals');

      // Step 5: Zero-Payout Direct-SaaS USD Reconciliation
      expect(text).toContain('zai reconcile record');
      expect(text).toContain('zai reconcile variance');
      expect(text).toContain('zai reconcile status');
      expect(text).toContain('sophia_zai_reconcile_direct_usd');
      expect(text).toContain('payoutHandledBySophia: false');

      // Zero private vault repo paths or unrendered i18n keys
      for (const forbidden of [
        'apps/zen-affiliate-intelligence',
        'zai-harness-vault',
        'zai-edge-worker',
        'LICENSE-COMMERCIAL.md',
        'V3-CORE.GUIDE.EYEBROW',
      ]) {
        expect(text).not.toContain(forbidden);
      }
    },
  );

  it('copies step commands on click and shows inline role="alert" when clipboard fails', async () => {
    render(<GuideClaudeCodeZaiPlaybook locale="en" />);

    const copyButtons = screen.getAllByRole('button', { name: /Copy commands for/ });
    expect(copyButtons).toHaveLength(5);

    fireEvent.click(copyButtons[0]!);
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        expect.stringContaining('curl -fsSL https://aff.mekongmind.com/api/zai/install'),
      );
      expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('chmod 600 ~/.zai/.env'));
      expect(writeTextMock).toHaveBeenCalledWith(
        expect.stringContaining('~/.zai/bin/zai cockpit --profile <your_handle>'),
      );
      expect(screen.getByText('Commands Copied')).toBeTruthy();
    });

    writeTextMock.mockRejectedValueOnce(new Error('clipboard denied'));
    fireEvent.click(copyButtons[4]!);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Clipboard unavailable');
    });
  });
});
