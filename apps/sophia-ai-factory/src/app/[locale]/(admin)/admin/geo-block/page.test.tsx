import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock('next/navigation', () => ({
  redirect: (url: string) => redirectMock(url),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: vi.fn(),
}));

vi.mock('@/components/admin/geo-block/geo-block-client', () => ({
  GeoBlockClient: ({ locale }: { locale: string }) => (
    <div data-testid="geo-block-client" data-locale={locale} />
  ),
}));

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import AdminGeoBlockPage, { generateMetadata } from './page';

describe('AdminGeoBlockPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates bilingual metadata for vi and en locales', async () => {
    const viMeta = await generateMetadata({ params: Promise.resolve({ locale: 'vi' }) });
    expect(viMeta.title).toContain('Việt Nam');

    const enMeta = await generateMetadata({ params: Promise.resolve({ locale: 'en' }) });
    expect(enMeta.title).toContain('Vietnam IP Geo-Block');
  });

  it('redirects unauthenticated visitors to locale login', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    await expect(
      AdminGeoBlockPage({ params: Promise.resolve({ locale: 'vi' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/vi/login?redirect=/admin/geo-block');
  });

  it('redirects non-admin users to dashboard with admin_required error', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u1', email: 'user@example.com' } as never);
    vi.mocked(isUserAdminWithRole).mockResolvedValue({ isAdmin: false, role: 'user' } as never);

    await expect(
      AdminGeoBlockPage({ params: Promise.resolve({ locale: 'en' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/en/dashboard?error=admin_required');
  });

  it('renders GeoBlockClient for authenticated admins', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'admin1', email: 'admin@example.com' } as never);
    vi.mocked(isUserAdminWithRole).mockResolvedValue({ isAdmin: true, role: 'admin' } as never);

    const element = await AdminGeoBlockPage({ params: Promise.resolve({ locale: 'vi' }) });
    const html = renderToStaticMarkup(element);
    expect(html).toContain('data-testid="geo-block-client"');
    expect(html).toContain('data-locale="vi"');
  });
});
