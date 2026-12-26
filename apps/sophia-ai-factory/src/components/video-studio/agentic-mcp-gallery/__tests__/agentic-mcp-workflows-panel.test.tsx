// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  AgenticMcpWorkflowsPanel,
  type ZaiSovereignCockpitSnapshot,
} from '@/components/video-studio/agentic-mcp-gallery';

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'test-csrf-mcp-token' }),
}));

describe('AgenticMcpWorkflowsPanel (5-Zone ZAi Sovereign Command Cockpit)', () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  it('renders all 5 Cockpit zones in Vietnamese, 4 client tabs, 18 MCP tools, and 7 inspiration recipes', () => {
    render(<AgenticMcpWorkflowsPanel locale="vi" userTier="MASTER" />);

    expect(screen.getByTestId('zai-sovereign-readiness-hud')).toBeTruthy();
    expect(screen.getByTestId('zai-atoz-mission-synthesizer')).toBeTruthy();
    expect(screen.getByTestId('zai-three-gate-blueprint-strip')).toBeTruthy();
    expect(screen.getByTestId('zai-sovereign-18-tools-matrix')).toBeTruthy();
    expect(screen.getByTestId('mcp-client-connection-drawer')).toBeTruthy();

    expect(screen.getByText('Tạo Khóa MCP API Key')).toBeTruthy();
    expect(screen.getByText('18 / 18 Tools')).toBeTruthy();
    expect(screen.getByText(/MASTER Đã Mở Khóa/)).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: 'Chép Prompt Tool' })).toHaveLength(18);
    expect(screen.getAllByRole('button', { name: 'Sao chép Prompt cho Agent' })).toHaveLength(7);

    // Native macOS Terminal.app Cockpit launcher box renders in Vietnamese with copy action
    const cockpitBox = screen.getByTestId('zai-native-cockpit-commands-box');
    expect(cockpitBox.textContent).toContain(
      'Buồng Lái Native macOS Terminal.app (Cô Lập Harness · Live HUD 10Hz)',
    );
    expect(cockpitBox.textContent).toContain(
      "~/.zai/bin/zai cockpit --profile 'YOUR_OPERATOR_HANDLE'",
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sao chép lệnh Buồng lái ZAi' }));
    expect(writeTextMock).toHaveBeenCalledWith(
      expect.stringContaining("~/.zai/bin/zai cockpit --profile 'YOUR_OPERATOR_HANDLE'"),
    );

    // Claude Code tab is active by default and shows both CLI commands and dual JSON config
    expect(screen.getByTestId('claude-code-cli-commands-box')).toBeTruthy();
    expect(screen.getAllByText(/zai-local/)).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Sao chép lệnh claude mcp add' }));
    expect(writeTextMock).toHaveBeenCalledWith(
      expect.stringContaining('claude mcp add --transport stdio zai-local -- ~/.zai/bin/zai mcp'),
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Claude Desktop' }));
    expect(screen.queryByTestId('claude-code-cli-commands-box')).toBeNull();
    expect(screen.getByTestId('zai-native-cockpit-commands-box')).toBeTruthy();
    expect(screen.getByText(/mcp-remote/)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Codex & Windsurf' }));
    expect(screen.getByText(/aff\.mekongmind\.com\/api\/mcp/)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Sao chép Prompt cho Agent' })[0]!);
    expect(writeTextMock).toHaveBeenCalledTimes(3);
  });

  it('hydrates SSR cockpitSnapshot, collapses Zone 5 when keys exist, and toggles drawer', () => {
    const snapshot: ZaiSovereignCockpitSnapshot = {
      mcpTotalTools: 18,
      activeApiKeyCount: 2,
      latestApiKeyPrefix: 'sk_live_9876',
      byokValidatedProviders: ['fal-ai', 'elevenlabs'],
      catalogTotalDeals: 347,
      policyDriftCount: 43,
      connectedSocialChannels: 3,
      isMasterUnlocked: true,
      selectableDeals: [
        {
          slug: 'framer',
          brandName: 'Framer',
          domain: 'framer.com',
          network: 'firstpromoter',
          commissionTerms: '50% recurring (12 months)',
          commissionRatePct: 50,
          cookieDays: 90,
          freeTrialDays: 0,
          cookieSafety: 'SAFE',
          evBaseUsd: 2546,
          weightedScore: 96,
          recommendedVanityCoupon: 'SITE50',
          policyDriftWarning: 'Commission window tightened from 90d to 60d',
        },
      ],
    };

    render(<AgenticMcpWorkflowsPanel locale="en" cockpitSnapshot={snapshot} />);

    expect(screen.getByText('sk_live_9876')).toBeTruthy();
    expect(screen.getByText('fal-ai')).toBeTruthy();
    expect(screen.getByText('elevenlabs')).toBeTruthy();
    expect(screen.getByText(/Commission window tightened from 90d to 60d/)).toBeTruthy();

    // Zone 5 is collapsed by default when activeApiKeyCount > 0
    expect(screen.queryByRole('tablist', { name: 'Select MCP Client' })).toBeNull();

    // Expand Zone 5 drawer via >= 44px toggle button
    fireEvent.click(screen.getByRole('button', { name: 'Show MCP Connection Setup' }));
    expect(screen.getByRole('tablist', { name: 'Select MCP Client' })).toBeTruthy();
  });

  it('synthesizes live /zai-atoz command, blocks intermediary/private domains, and triggers Flow NLE handoff', async () => {
    const onOpenFlowNle = vi.fn();
    render(<AgenticMcpWorkflowsPanel locale="en" onOpenFlowNle={onOpenFlowNle} />);

    // Update market, hook count, BYOK tier, affiliate code
    fireEvent.change(screen.getByLabelText('Market (12 Countries)'), { target: { value: 'JP' } });
    fireEvent.change(screen.getByLabelText('Hook Count (3–7)'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Affiliate Code'), { target: { value: 'alpha_jp' } });
    fireEvent.click(screen.getByRole('button', { name: 'Flagship Kling 4.0' }));

    const cmdBox = screen.getByTestId('zai-synthesized-command-box');
    expect(cmdBox.textContent).toContain('--market JP');
    expect(cmdBox.textContent).toContain('--hooks 5');
    expect(cmdBox.textContent).toContain('--affiliate-code "alpha_jp_jp_h5"');
    expect(cmdBox.textContent).toContain('--render-tier flagship_kling');
    expect(cmdBox.textContent).toContain('--exit-7-lock');

    // Cost updates live: 1.45 + 5*0.85 = 5.70 + 10% (0.57) = $6.27
    expect(screen.getByTestId('zai-byok-cost-total').textContent).toBe('$6.27');

    // Copy /zai-atoz command & 18-MCP agent prompt
    fireEvent.click(screen.getByRole('button', { name: 'Copy /zai-atoz Command' }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('/zai-atoz --domain'));
    });

    fireEvent.click(screen.getByRole('button', { name: 'Copy 18-MCP Agent Prompt' }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('GATE 1 (LOCK)'));
    });

    // Flow NLE handoff button
    fireEvent.click(screen.getByRole('button', { name: 'Send to 60fps Flow NLE' }));
    expect(onOpenFlowNle).toHaveBeenCalledTimes(1);

    // Intermediary Veto Shield blocks partnerstack.com and localhost
    const customDomainInput = screen.getByLabelText('Custom Direct-Brand SaaS Domain');
    fireEvent.change(customDomainInput, { target: { value: 'https://partnerstack.com/offers' } });
    expect(screen.getByTestId('zai-intermediary-veto-alert').textContent).toContain('partnerstack');
    expect(
      (screen.getByRole('button', { name: /Copy \/zai-atoz Command|Copied \/zai-atoz/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    fireEvent.change(customDomainInput, { target: { value: 'http://127.0.0.1:8080' } });
    expect(screen.getByTestId('zai-intermediary-veto-alert').textContent).toContain('127.0.0.1');
  });

  it('switches 3-Gate Blueprint Strip and filters 18-Tool MCP Matrix across pillars', async () => {
    render(<AgenticMcpWorkflowsPanel locale="en" />);

    // Zone 3: Click Gate 2 and Gate 3
    fireEvent.click(
      screen.getByRole('button', { name: /GATE 2: PREPARE/ }),
    );
    expect(screen.getByTestId('zai-three-gate-detail').textContent).toContain(
      'sophia_check_byok_balance',
    );

    fireEvent.click(
      screen.getByRole('button', { name: /GATE 3: EXECUTE/ }),
    );
    expect(screen.getByTestId('zai-three-gate-detail').textContent).toContain(
      'sophia_zai_reconcile_direct_usd',
    );

    // Zone 4: Filter to De-AI QA & C2PA (2 tools)
    fireEvent.click(screen.getByRole('button', { name: 'De-AI QA & C2PA' }));
    expect(screen.getAllByRole('button', { name: 'Copy Tool Prompt' })).toHaveLength(2);
    expect(screen.getByTestId('mcp-tool-card-sophia_run_vlm_5pass_qa_critic')).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Copy Tool Prompt' })[0]!);
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('sophia_run_vlm_5pass_qa_critic'));
    });

    // Reset to All 18
    fireEvent.click(screen.getByRole('button', { name: 'All 18' }));
    expect(screen.getAllByRole('button', { name: /Copy Tool Prompt|Tool Prompt Copied/ })).toHaveLength(18);
  });

  it('renders English UI and mints an MCP API key with 4-state async feedback', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        fullKey: 'raas_live_mcp_key_once_999',
        keyId: 'kid_999',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<AgenticMcpWorkflowsPanel locale="en" />);

    const createBtn = screen.getByRole('button', { name: 'Create MCP API Key' });
    fireEvent.click(createBtn);

    await waitFor(() => {
      expect(screen.getByText('raas_live_mcp_key_once_999')).toBeTruthy();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/api-keys',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'x-csrf-token': 'test-csrf-mcp-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Sophia Video MCP Agent',
          permissions: ['video:read', 'video:write'],
        }),
      }),
    );

    // Minted key should populate the 1-Click MASTER installer, Claude Code CLI box, and JSON config
    expect(screen.getAllByText(/Bearer raas_live_mcp_key_once_999/)).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'Copy API Key' }));
    expect(writeTextMock).toHaveBeenCalledWith('raas_live_mcp_key_once_999');

    fireEvent.click(screen.getByRole('button', { name: 'Copy claude mcp add' }));
    expect(writeTextMock).toHaveBeenCalledWith(
      expect.stringContaining('Authorization: Bearer raas_live_mcp_key_once_999'),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Copy JSON Config' }));
    expect(writeTextMock).toHaveBeenCalledTimes(3);

    // Clipboard failure on key, CLI commands, and config shows inline alert instead of false confirmation
    writeTextMock.mockRejectedValueOnce(new Error('denied'));
    fireEvent.click(screen.getByRole('button', { name: /Copy API Key|Key Copied/ }));
    await waitFor(() => {
      expect(screen.getByText(/Clipboard write failed/)).toBeTruthy();
    });

    writeTextMock.mockRejectedValueOnce(new Error('denied'));
    fireEvent.click(screen.getByRole('button', { name: /Copy claude mcp add|CLI Commands Copied/ }));
    await waitFor(() => {
      expect(screen.getByText(/copy the terminal commands below manually/)).toBeTruthy();
    });

    // Native macOS Terminal.app Cockpit launcher box in English with copy + alert fallback
    const cockpitBoxEn = screen.getByTestId('zai-native-cockpit-commands-box');
    expect(cockpitBoxEn.textContent).toContain(
      'macOS Native Terminal.app Cockpit (Hermetic Sandbox · 10Hz Live HUD)',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy ZAi Cockpit Command' }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        expect.stringContaining("~/.zai/bin/zai atoz preflight-and-run --profile 'YOUR_OPERATOR_HANDLE'"),
      );
      expect(screen.getByRole('button', { name: 'Cockpit Command Copied' })).toBeTruthy();
    });

    writeTextMock.mockRejectedValueOnce(new Error('denied'));
    fireEvent.click(screen.getByRole('button', { name: /Copy ZAi Cockpit Command|Cockpit Command Copied/ }));
    await waitFor(() => {
      expect(screen.getByText(/copy the cockpit commands below manually/)).toBeTruthy();
    });

    writeTextMock.mockRejectedValueOnce(new Error('denied'));
    fireEvent.click(screen.getByRole('button', { name: /Copy JSON Config|Config Copied/ }));
    await waitFor(() => {
      expect(screen.getByText(/copy the JSON snippet below manually/)).toBeTruthy();
    });
  });

  it('renders inline role="alert" error when key minting fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: 'Rate limit exceeded' }),
      }),
    );

    render(<AgenticMcpWorkflowsPanel locale="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Create MCP API Key' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Rate limit exceeded');
    });
  });

  it('renders inline role="alert" error on network rejection and does not falsely confirm failed clipboard copy', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    writeTextMock.mockRejectedValueOnce(new Error('clipboard denied'));

    render(<AgenticMcpWorkflowsPanel locale="vi" />);
    fireEvent.click(screen.getByRole('button', { name: 'Tạo Khóa MCP API Key' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Lỗi kết nối mạng');
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'Sao chép Prompt cho Agent' })[0]!);
    await waitFor(() => {
      expect(screen.getByText(/Trình duyệt chặn clipboard/)).toBeTruthy();
    });
    expect(screen.queryByText('Đã sao chép Prompt!')).toBeNull();
  });

  it('uses localized fallback error when server returns empty non-ok response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => {
          throw new Error('non-json');
        },
      }),
    );

    render(<AgenticMcpWorkflowsPanel locale="vi" />);
    fireEvent.click(screen.getByRole('button', { name: 'Tạo Khóa MCP API Key' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Không thể tạo khóa MCP API Key');
    });
  });

  it('auto-fills operatorHandle from snapshot and embeds minted key into 1-click MASTER ZAi self-install box', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          fullKey: 'raas_live_master_huuthong_777',
          keyId: 'kid_777',
        }),
      }),
    );

    const snapshot: ZaiSovereignCockpitSnapshot = {
      mcpTotalTools: 18,
      activeApiKeyCount: 0,
      latestApiKeyPrefix: null,
      byokValidatedProviders: ['fal-ai'],
      catalogTotalDeals: 347,
      policyDriftCount: 43,
      connectedSocialChannels: 1,
      isMasterUnlocked: true,
      operatorHandle: 'huuthong.dongthap',
      selectableDeals: [],
    };

    render(<AgenticMcpWorkflowsPanel locale="vi" cockpitSnapshot={snapshot} />);

    expect(screen.getByTestId('zai-self-onboarding-quick-strip')).toBeTruthy();
    const installBox = screen.getByTestId('zai-master-self-install-box');
    expect(installBox.textContent).toContain(
      "curl -fsSL 'https://aff.mekongmind.com/api/zai/install' -H 'Authorization: Bearer YOUR_SOPHIA_API_KEY' | bash",
    );
    expect(installBox.textContent).toContain("~/.zai/bin/zai cockpit --profile 'huuthong.dongthap'");

    const cockpitBox = screen.getByTestId('zai-native-cockpit-commands-box');
    expect(cockpitBox.textContent).toContain("~/.zai/bin/zai cockpit --profile 'huuthong.dongthap'");
    expect(cockpitBox.textContent).toContain('Option+A Duyệt Exit-7');

    fireEvent.click(screen.getByRole('button', { name: 'Tạo Khóa MCP API Key' }));
    await waitFor(() => {
      expect(installBox.textContent).toContain(
        "curl -fsSL 'https://aff.mekongmind.com/api/zai/install' -H 'Authorization: Bearer raas_live_master_huuthong_777' | bash",
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sao chép lệnh cài ZAi 1-Click' }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        expect.stringContaining('Authorization: Bearer raas_live_master_huuthong_777'),
      );
      expect(screen.getByRole('button', { name: 'Đã sao chép lệnh cài ZAi' })).toBeTruthy();
    });

    writeTextMock.mockRejectedValueOnce(new Error('denied'));
    fireEvent.click(screen.getByRole('button', { name: /Sao chép lệnh cài ZAi 1-Click|Đã sao chép lệnh cài ZAi/ }));
    await waitFor(() => {
      expect(screen.getByText(/sao chép thủ công lệnh cài đặt ZAi bên dưới/)).toBeTruthy();
    });
  });
});
