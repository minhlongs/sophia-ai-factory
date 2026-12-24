import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ReferralLinksTab } from '../referral-links-tab';

describe('ReferralLinksTab', () => {
  it('renders English links, handles subId change, and copies web and telegram links', () => {
    const setSubId = vi.fn();
    const copyToClipboard = vi.fn();

    render(
      <ReferralLinksTab
        isVi={false}
        subId="tiktok_01"
        setSubId={setSubId}
        primaryShareLink="https://sophia.app/?ref=ABC&sub=tiktok_01"
        telegramBotLink="https://t.me/Sophia_Bbot?start=ref_ABC"
        copiedKey={null}
        copyToClipboard={copyToClipboard}
      />,
    );

    expect(screen.getByText('Personalized Affiliate Share Link')).toBeInTheDocument();
    expect(screen.getByText('Telegram Sales Bot Deep Link')).toBeInTheDocument();

    const input = screen.getByDisplayValue('tiktok_01');
    fireEvent.change(input, { target: { value: 'yt_shorts' } });
    expect(setSubId).toHaveBeenCalledWith('yt_shorts');

    const copyButtons = screen.getAllByRole('button', { name: 'Copy' });
    expect(copyButtons).toHaveLength(2);

    fireEvent.click(copyButtons[0]);
    expect(copyToClipboard).toHaveBeenCalledWith(
      'https://sophia.app/?ref=ABC&sub=tiktok_01',
      'web-link',
    );

    fireEvent.click(copyButtons[1]);
    expect(copyToClipboard).toHaveBeenCalledWith(
      'https://t.me/Sophia_Bbot?start=ref_ABC',
      'tg-link',
    );
  });

  it('renders Vietnamese copy and copied states for both buttons', () => {
    const { rerender } = render(
      <ReferralLinksTab
        isVi
        subId=""
        setSubId={vi.fn()}
        primaryShareLink="https://sophia.app/?ref=ABC"
        telegramBotLink="https://t.me/Sophia_Bbot?start=ref_ABC"
        copiedKey="web-link"
        copyToClipboard={vi.fn()}
      />,
    );

    expect(screen.getByText('Link Tiếp Thị Chính Thức')).toBeInTheDocument();
    expect(screen.getByText('Đã chép')).toBeInTheDocument();
    expect(screen.getByText('Sao chép')).toBeInTheDocument();

    rerender(
      <ReferralLinksTab
        isVi={false}
        subId=""
        setSubId={vi.fn()}
        primaryShareLink="https://sophia.app/?ref=ABC"
        telegramBotLink="https://t.me/Sophia_Bbot?start=ref_ABC"
        copiedKey="tg-link"
        copyToClipboard={vi.fn()}
      />,
    );

    expect(screen.getByText('Copied')).toBeInTheDocument();
    expect(screen.getByText('Copy')).toBeInTheDocument();
  });
});
