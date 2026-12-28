// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import { GuideZaiMarketingKitPlaybook } from '../guide-zai-marketing-kit-playbook';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

describe('GuideZaiMarketingKitPlaybook (ZAi Marketing Kit Control Plane x Sophia Execution Plane)', () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(['vi', 'en'] as const)(
    'renders bilingual header, architecture pills, Direct-Brand Zero-Payout guard, and all 6 interactive outcome tabs (%s)',
    (locale) => {
      const { container } = render(<GuideZaiMarketingKitPlaybook locale={locale} />);
      const root = screen.getByTestId('guide-zai-marketing-kit-playbook');
      expect(root).toBeTruthy();

      const headerText = container.textContent ?? '';
      expect(headerText).toContain('ZAi Marketing Kit Control Plane');
      expect(headerText).toContain(`${COUNTS.zaiCliTopCommands} CLI`);
      expect(headerText).toContain(`${COUNTS.zaiLocalMcpTools} Local MCP [${COUNTS.zaiCoreProfileMcpTools}-Core]`);
      expect(headerText).toContain(`Sophia /api/mcp ${COUNTS.sophiaCloudMcpTools}-Tool Execution Engine`);
      expect(headerText).toContain(`${COUNTS.dualTotalMcpTools} Dual MCP`);
      expect(headerText).not.toContain('29 CLI');
      expect(headerText).not.toContain('48 Dual MCP');
      expect(headerText).not.toContain('15-Tool Execution Engine');
      expect(headerText).toContain('Zero-Shopify Dual-Read GEO');
      expect(headerText).toContain('SHA-256 Claim Gate');
      expect(headerText).toContain('Exit-7 Human Approval');
      expect(headerText).not.toContain('apps/zen-affiliate-intelligence');
      expect(headerText).not.toContain('node bin/zai.mjs');

      // Direct-Brand Zero-Payout & Vault Guard
      expect(headerText).toContain('payoutHandledBySophia: false');
      expect(headerText).toContain('none_self_withdraw_on_saas');
      expect(headerText).toContain('firstpromoter');
      expect(headerText).toContain('rewardful');
      expect(headerText).toContain('tolt');
      expect(headerText).toContain('promotekit');
      expect(headerText).toContain('${secret:SOPHIA_RAAS_API_KEY}');

      // All 6 interactive outcome tabs + Copy button enforce WCAG >= 44px touch targets
      const tabs = screen.getAllByRole('tab');
      expect(tabs).toHaveLength(6);
      for (const tab of tabs) {
        expect(tab.className).toContain('min-h-[44px]');
      }
      const copyButton = screen.getByRole('button', {
        name: locale === 'vi' ? /Sao chép lệnh/ : /Copy commands for/,
      });
      expect(copyButton.className).toContain('min-h-[44px]');

      // Outcome 1 active by default: research + competitor + budget-calc + zai_mkt_brand_battlecard
      expect(screen.getByTestId('outcome-panel-outcome-1-research')).toBeTruthy();
      expect(container.textContent).toContain('zai mkt research');
      expect(container.textContent).toContain('zai mkt competitor');
      expect(container.textContent).toContain('zai mkt budget-calc');
      expect(container.textContent).toContain('zai_mkt_brand_battlecard');

      // Outcome 2: brand + copy 25-point CRO
      fireEvent.click(screen.getByTestId('outcome-tab-outcome-2-copy'));
      expect(screen.getByTestId('outcome-panel-outcome-2-copy')).toBeTruthy();
      expect(container.textContent).toContain('zai mkt brand');
      expect(container.textContent).toContain('zai mkt copy');
      expect(container.textContent).toContain('zai_mkt_copy_cro');

      // Outcome 3: pSEO / Dual-Read GEO + geo-guard + sophia_compile_geo_seo_pack
      fireEvent.click(screen.getByTestId('outcome-tab-outcome-3-seo'));
      expect(screen.getByTestId('outcome-panel-outcome-3-seo')).toBeTruthy();
      expect(container.textContent).toContain('zai mkt seo');
      expect(container.textContent).toContain('zai mkt geo-guard');
      expect(container.textContent).toContain('sophia_compile_geo_seo_pack');
      expect(container.textContent).toContain('/review');
      expect(container.textContent).toContain('/compare');
      expect(container.textContent).toContain('/best');
      expect(container.textContent).toContain('/deals');
      expect(container.textContent).toContain('/md');

      // Outcome 4: 3-Hook A/B UCB1 + reel-fx + verify-delivery
      fireEvent.click(screen.getByTestId('outcome-tab-outcome-4-abtest'));
      expect(screen.getByTestId('outcome-panel-outcome-4-abtest')).toBeTruthy();
      expect(container.textContent).toContain('zai mkt ab-test');
      expect(container.textContent).toContain('zai mkt reel-fx');
      expect(container.textContent).toContain('zai mkt verify-delivery');
      expect(container.textContent).toContain('zai_mkt_plan_campaign_ab');

      // Outcome 5: zai atoz -> Campaign create -> Exit-7 approve -> push-sophia + sophia_execute_marketing_campaign
      fireEvent.click(screen.getByTestId('outcome-tab-outcome-5-campaign'));
      expect(screen.getByTestId('outcome-panel-outcome-5-campaign')).toBeTruthy();
      expect(container.textContent).toContain('zai atoz');
      expect(container.textContent).toContain('zai mkt campaign create');
      expect(container.textContent).toContain('zai approve --type campaign');
      expect(container.textContent).toContain('zai mkt push-sophia');
      expect(container.textContent).toContain('${secret:SOPHIA_RAAS_API_KEY}');
      expect(container.textContent).toContain('sophia_execute_marketing_campaign');
      expect(container.textContent).toContain('HyperFrames 60fps');

      // Outcome 6: Telemetry pull + yt-studio + 5-layer funnel debug
      fireEvent.click(screen.getByTestId('outcome-tab-outcome-6-analytics'));
      expect(screen.getByTestId('outcome-panel-outcome-6-analytics')).toBeTruthy();
      expect(container.textContent).toContain('zai mkt analytics');
      expect(container.textContent).toContain('zai mkt yt-studio');
      expect(container.textContent).toContain('sophia_pull_marketing_telemetry');
      expect(container.textContent).toContain('zai_mkt_analyze_telemetry');
    },
  );

  it('copies active outcome commands, shows inline role="alert" confirmation, and resets after timeout', async () => {
    vi.useFakeTimers();
    render(<GuideZaiMarketingKitPlaybook locale="en" />);

    fireEvent.click(screen.getByTestId('outcome-tab-outcome-5-campaign'));
    const copyButton = screen.getByRole('button', { name: /Copy commands for/ });

    await act(async () => {
      fireEvent.click(copyButton);
    });

    expect(writeTextMock).toHaveBeenCalledWith(
      expect.stringContaining("zai mkt push-sophia --campaign <campaign_id> --api-key '${secret:SOPHIA_RAAS_API_KEY}'"),
    );
    expect(screen.getByText('Commands Copied')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Commands copied to clipboard');

    // Clicking again clears the pending timer cleanly
    await act(async () => {
      fireEvent.click(copyButton);
    });

    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByText('Copy Commands')).toBeTruthy();
  });

  it('shows inline role="alert" fallback when navigator.clipboard rejects or is unavailable (vi + en)', async () => {
    const { rerender } = render(<GuideZaiMarketingKitPlaybook locale="vi" />);

    writeTextMock.mockRejectedValueOnce(new Error('clipboard permission denied'));
    fireEvent.click(screen.getByRole('button', { name: /Sao chép lệnh/ }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Không thể truy cập clipboard');
    });

    // Switch tab clears error alert
    fireEvent.click(screen.getByTestId('outcome-tab-outcome-2-copy'));
    expect(screen.queryByRole('alert')).toBeNull();

    // Missing clipboard API in English locale
    rerender(<GuideZaiMarketingKitPlaybook locale="en" />);
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });

    fireEvent.click(screen.getByRole('button', { name: /Copy commands for/ }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Clipboard unavailable');
    });
  });

  it('supports WAI-ARIA roving tabIndex and keyboard navigation (ArrowRight, ArrowLeft, Home, End)', () => {
    render(<GuideZaiMarketingKitPlaybook locale="en" />);

    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
    expect(tabs[0]?.getAttribute('tabindex')).toBe('0');
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('false');
    expect(tabs[1]?.getAttribute('tabindex')).toBe('-1');

    const initialPanel = screen.getByRole('tabpanel');
    expect(initialPanel.getAttribute('aria-labelledby')).toBe('tab-outcome-1-research');
    expect(tabs[0]?.getAttribute('aria-controls')).toBe('panel-outcome-1-research');

    // ArrowRight moves from tab 0 -> tab 1
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' });
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe('tab-outcome-2-copy');

    // ArrowLeft moves back to tab 0
    fireEvent.keyDown(tabs[1]!, { key: 'ArrowLeft' });
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');

    // End jumps to last tab (outcome 6)
    fireEvent.keyDown(tabs[0]!, { key: 'End' });
    expect(tabs[5]?.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('outcome-panel-outcome-6-analytics')).toBeTruthy();

    // Home jumps back to first tab (outcome 1)
    fireEvent.keyDown(tabs[5]!, { key: 'Home' });
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');

    // Unrelated key does not change active tab
    fireEvent.keyDown(tabs[0]!, { key: 'Enter' });
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
  });

  it('clears copied state when a subsequent copy fails so only one role="alert" renders', async () => {
    render(<GuideZaiMarketingKitPlaybook locale="en" />);

    const copyButton = screen.getByRole('button', { name: /Copy commands for/ });
    fireEvent.click(copyButton);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Commands copied to clipboard');
    });

    writeTextMock.mockRejectedValueOnce(new Error('clipboard revoked'));
    fireEvent.click(copyButton);
    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      expect(alerts).toHaveLength(1);
      expect(alerts[0]?.textContent).toContain('Clipboard unavailable');
    });
  });

  it('clears pending reset timer on unmount without warnings', async () => {
    vi.useFakeTimers();
    const { unmount } = render(<GuideZaiMarketingKitPlaybook locale="vi" />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Sao chép lệnh/ }));
    });
    expect(screen.getByText('Đã sao chép lệnh')).toBeTruthy();

    unmount();
    act(() => {
      vi.advanceTimersByTime(2500);
    });
  });
});
