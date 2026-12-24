// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { U01ScreenSwitch } from '../u01-screen-switch';

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'dark', setTheme: vi.fn() }),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'vi',
}));

vi.mock('@/navigation', () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/register',
}));

vi.mock('@/components/stitch/screens/auth/register/use-register-2027-state', () => ({
  useRegister2027State: () => ({
    step: 'form',
    formState: {
      companyName: '',
      email: '',
      password: '',
      confirmPassword: '',
      agreeTerms: false,
    },
    setFormState: vi.fn(),
    loading: false,
    error: null,
    passkeyLoading: false,
    otpSending: false,
    otpSent: false,
    otpCode: '',
    setOtpCode: vi.fn(),
    otpVerifying: false,
    handleSubmit: vi.fn(async () => {}),
    handleSendOtp: vi.fn(async () => {}),
    handleVerifyOtp: vi.fn(async () => {}),
    handlePasskey: vi.fn(async () => {}),
  }),
}));

vi.mock('@/components/stitch/screens/auth/register/register-success-view', () => ({
  RegisterSuccessView: () => <div data-testid="register-success" />,
}));

vi.mock('@/components/stitch/screens/login/form/email-otp-panel', () => ({
  EmailOtpPanel: () => <div data-testid="otp-panel" />,
}));

describe('U01ScreenSwitch', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('threads redirectTo and refCode into signInHref and renders desktop dark view', () => {
    const { container } = render(
      <U01ScreenSwitch redirectTo="/dashboard/first-value" refCode="AFF777" />,
    );

    expect(screen.getByRole('main').getAttribute('id')).toBe('main-content');
    const signInLinks = Array.from(container.querySelectorAll('a')).filter((a) =>
      a.getAttribute('href')?.startsWith('/login'),
    );
    expect(signInLinks.length).toBeGreaterThan(0);
    expect(signInLinks[0]?.getAttribute('href')).toBe(
      '/login?next=%2Fdashboard%2Ffirst-value&ref=AFF777',
    );
  });
});
