import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const mockGetD1 = vi.fn();
const mockResolveReviewByToken = vi.fn();

vi.mock('@/seed/db/client', () => ({
  getD1: (...args: unknown[]) => mockGetD1(...args),
}));

vi.mock('@/tree/organizations/review-service', () => ({
  resolveReviewByToken: (...args: unknown[]) => mockResolveReviewByToken(...args),
}));

vi.mock('@/forest/agency/client-video-review-portal', () => ({
  ClientVideoReviewPortal: ({
    review,
    locale,
  }: {
    review: { videoTitle: string };
    locale: string;
  }) => (
    <div data-testid="review-portal">
      {review.videoTitle} ({locale})
    </div>
  ),
}));

import ClientReviewPage, { generateMetadata } from '../page';

describe('ClientReviewPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates metadata with client branding, without client branding, and on fallback/error', async () => {
    mockGetD1.mockResolvedValueOnce(null);
    await expect(
      generateMetadata({ params: Promise.resolve({ locale: 'vi', token: 'tok-1' }) }),
    ).resolves.toEqual({ title: 'Duyệt Video Khách Hàng | Sophia AI Factory' });

    mockGetD1.mockResolvedValueOnce({});
    mockResolveReviewByToken.mockResolvedValueOnce({
      videoTitle: 'Promo Cut',
      subaccountBranding: { clientName: 'Acme Corp' },
    });
    await expect(
      generateMetadata({ params: Promise.resolve({ locale: 'en', token: 'tok-2' }) }),
    ).resolves.toMatchObject({
      title: 'Review Video: Promo Cut — Acme Corp',
      robots: { index: false, follow: false },
    });

    mockGetD1.mockResolvedValueOnce({});
    mockResolveReviewByToken.mockResolvedValueOnce({
      videoTitle: 'Demo Video',
      subaccountBranding: null,
    });
    await expect(
      generateMetadata({ params: Promise.resolve({ locale: 'vi', token: 'tok-3' }) }),
    ).resolves.toMatchObject({
      title: 'Duyệt Video: Demo Video',
    });

    mockGetD1.mockResolvedValueOnce({});
    mockResolveReviewByToken.mockRejectedValueOnce(new Error('DB error'));
    await expect(
      generateMetadata({ params: Promise.resolve({ locale: 'en', token: 'tok-4' }) }),
    ).resolves.toEqual({
      title: 'Client Video Review | Sophia AI Factory',
      robots: { index: false, follow: false },
    });
  });

  it('renders ClientVideoReviewPortal when review token is valid and not expired', async () => {
    mockGetD1.mockResolvedValue({});
    mockResolveReviewByToken.mockResolvedValue({
      videoTitle: 'Q4 Launch Reel',
      isExpired: false,
    });

    const el = await ClientReviewPage({
      params: Promise.resolve({ locale: 'en', token: 'valid-token' }),
    });
    render(el);
    expect(screen.getByTestId('review-portal')).toHaveTextContent('Q4 Launch Reel (en)');
  });

  it('renders error cards for unavailable DB, expired link, REVIEW_NOT_FOUND, and generic errors', async () => {
    // 1. DB unavailable (vi)
    mockGetD1.mockResolvedValueOnce(null);
    const dbErrVi = await ClientReviewPage({
      params: Promise.resolve({ locale: 'vi', token: 't1' }),
    });
    const r1 = render(dbErrVi);
    expect(screen.getByText('Không thể truy cập bản thảo')).toBeInTheDocument();
    expect(screen.getByText(/Dịch vụ lưu trữ dữ liệu tạm thời không khả dụng/)).toBeInTheDocument();
    r1.unmount();

    // 2. DB unavailable (en)
    mockGetD1.mockResolvedValueOnce(null);
    const dbErrEn = await ClientReviewPage({
      params: Promise.resolve({ locale: 'en', token: 't1' }),
    });
    const r2 = render(dbErrEn);
    expect(screen.getByText('Unable to Access Video Review')).toBeInTheDocument();
    expect(screen.getByText(/Database service is temporarily unavailable/)).toBeInTheDocument();
    r2.unmount();

    // 3. Expired link (vi & en)
    mockGetD1.mockResolvedValue({});
    mockResolveReviewByToken.mockResolvedValueOnce({ videoTitle: 'Old', isExpired: true });
    const expVi = await ClientReviewPage({
      params: Promise.resolve({ locale: 'vi', token: 't2' }),
    });
    const r3 = render(expVi);
    expect(screen.getByText(/Liên kết duyệt video này đã hết hạn/)).toBeInTheDocument();
    r3.unmount();

    mockResolveReviewByToken.mockResolvedValueOnce({ videoTitle: 'Old', isExpired: true });
    const expEn = await ClientReviewPage({
      params: Promise.resolve({ locale: 'en', token: 't2' }),
    });
    const r4 = render(expEn);
    expect(screen.getByText(/This video review link has expired/)).toBeInTheDocument();
    r4.unmount();

    // 4. REVIEW_NOT_FOUND (vi & en)
    mockResolveReviewByToken.mockRejectedValueOnce(new Error('REVIEW_NOT_FOUND'));
    const nfVi = await ClientReviewPage({
      params: Promise.resolve({ locale: 'vi', token: 't3' }),
    });
    const r5 = render(nfVi);
    expect(screen.getByText(/Liên kết duyệt video không tồn tại/)).toBeInTheDocument();
    r5.unmount();

    mockResolveReviewByToken.mockRejectedValueOnce(new Error('REVIEW_NOT_FOUND'));
    const nfEn = await ClientReviewPage({
      params: Promise.resolve({ locale: 'en', token: 't3' }),
    });
    const r6 = render(nfEn);
    expect(screen.getByText(/This video review link does not exist/)).toBeInTheDocument();
    r6.unmount();

    // 5. Generic error (non-Error throw, vi & en)
    mockResolveReviewByToken.mockRejectedValueOnce('unexpected failure');
    const genVi = await ClientReviewPage({
      params: Promise.resolve({ locale: 'vi', token: 't4' }),
    });
    const r7 = render(genVi);
    expect(screen.getByText(/Không thể tải bản thảo video/)).toBeInTheDocument();
    r7.unmount();

    mockResolveReviewByToken.mockRejectedValueOnce(new Error('boom'));
    const genEn = await ClientReviewPage({
      params: Promise.resolve({ locale: 'en', token: 't4' }),
    });
    render(genEn);
    expect(screen.getByText(/Unable to load video draft/)).toBeInTheDocument();
  });
});
