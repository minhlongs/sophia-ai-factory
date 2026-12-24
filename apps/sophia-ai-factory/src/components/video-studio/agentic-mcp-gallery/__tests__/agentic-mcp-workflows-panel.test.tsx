// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AgenticMcpWorkflowsPanel } from '@/components/video-studio/agentic-mcp-gallery';

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'test-csrf-mcp-token' }),
}));

describe('AgenticMcpWorkflowsPanel', () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  it('renders bilingual Vietnamese UI, 4 client tabs, Claude Code CLI commands, and 7 inspiration gallery cards', () => {
    render(<AgenticMcpWorkflowsPanel locale="vi" />);

    expect(screen.getByText('Tạo Khóa MCP API Key')).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: 'Sao chép Prompt cho Agent' })).toHaveLength(7);

    // Claude Code tab is active by default and shows both CLI commands and dual JSON config
    expect(screen.getByTestId('claude-code-cli-commands-box')).toBeTruthy();
    expect(screen.getByText(/zai-workstation-local/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sao chép lệnh claude mcp add' }));
    expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('claude mcp add --transport stdio zai-local'));

    fireEvent.click(screen.getByRole('tab', { name: 'Claude Desktop' }));
    expect(screen.queryByTestId('claude-code-cli-commands-box')).toBeNull();
    expect(screen.getByText(/mcp-remote/)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'OpenClaw' }));
    expect(screen.getByText(/aff\.mekongmind\.com\/api\/mcp/)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Sao chép Prompt cho Agent' })[0]!);
    expect(writeTextMock).toHaveBeenCalledTimes(2);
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

    // Minted key should populate BOTH the Claude Code CLI command block and the client config JSON
    expect(screen.getAllByText(/Bearer raas_live_mcp_key_once_999/)).toHaveLength(2);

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
});
