import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AgentInspectorHud } from '@/forest/components/aeo/agent-inspector-hud';
import { AgentDeepLinkBar } from '@/forest/components/aeo/agent-deep-link-bar';

describe('AgentInspectorHud & AgentDeepLinkBar accessibility', () => {
  const sampleUrl = 'https://sophia-ai-factory.minhlong-rice.workers.dev/en/pricing';

  it('exposes aria-expanded on HUD toggle, aria-label on close button, and 44px mobile touch targets', () => {
    render(
      <AgentInspectorHud
        markdownContent="# Sophia Pricing"
        canonicalUrl={sampleUrl}
        locale="en"
      />,
    );

    const toggleButton = screen.getByRole('button', { name: 'Inspect' });
    expect(toggleButton.getAttribute('aria-expanded')).toBe('false');
    expect(toggleButton.className).toContain('min-h-[44px]');
    expect(toggleButton.className).toContain('min-w-[44px]');

    const copyButton = screen.getByRole('button', { name: /Copy LLM Context/i });
    expect(copyButton.className).toContain('min-h-[44px]');
    expect(copyButton.className).toContain('min-w-[44px]');

    fireEvent.click(toggleButton);

    expect(toggleButton.getAttribute('aria-expanded')).toBe('true');

    const closeButton = screen.getByRole('button', { name: 'Close Agent Inspector' });
    expect(closeButton).toBeTruthy();
    expect(closeButton.className).toContain('min-h-[44px]');
    expect(closeButton.className).toContain('min-w-[44px]');

    fireEvent.click(closeButton);
    expect(toggleButton.getAttribute('aria-expanded')).toBe('false');
  });

  it('uses localized Vietnamese aria-label for close button', () => {
    render(
      <AgentInspectorHud
        markdownContent="# Bảng giá Sophia"
        canonicalUrl="https://sophia-ai-factory.minhlong-rice.workers.dev/vi/pricing"
        locale="vi"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Inspect' }));
    expect(screen.getByRole('button', { name: 'Đóng bảng đọc AI' })).toBeTruthy();
  });

  it('renders AgentDeepLinkBar links with 44px mobile touch targets and compact desktop height', () => {
    render(<AgentDeepLinkBar canonicalUrl={sampleUrl} isVi={false} />);

    for (const label of ['ChatGPT', 'Claude', 'Perplexity']) {
      const link = screen.getByRole('link', { name: new RegExp(label, 'i') });
      expect(link.className).toContain('min-h-[44px]');
      expect(link.className).toContain('sm:min-h-[28px]');
    }
  });
});
