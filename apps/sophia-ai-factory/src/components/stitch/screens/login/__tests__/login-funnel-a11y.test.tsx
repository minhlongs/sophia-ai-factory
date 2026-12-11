// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { LoginFormView } from '../form/login-form-view';

const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockRedirect = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    mockRedirect(url);
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'vi',
}));

vi.mock('@/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => '/login',
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

vi.mock('@/seed/auth/better-auth-client', () => ({
  authClient: {
    signIn: {
      email: vi.fn(),
      passkey: vi.fn(),
      emailOtp: vi.fn(),
    },
    emailOtp: {
      sendVerificationOtp: vi.fn(),
    },
  },
}));

vi.mock('@/seed/pilot/pilot-access-policy', () => ({
  isPilotInviteOnlyEnabled: () => false,
}));

vi.mock('@/seed/email/cloudflare-email-client', () => ({
  isCloudflareEmailConfigured: async () => true,
}));

vi.mock('@/components/stitch/screens/login', () => ({
  LoginPage: ({ redirectTo }: { redirectTo?: string }) => (
    <div data-testid="mock-login-page" data-redirect={redirectTo ?? ''} />
  ),
}));

vi.mock('@/components/stitch/v2/u01/u01-screen-switch', () => ({
  U01ScreenSwitch: ({ redirectTo, refCode }: { redirectTo?: string; refCode?: string }) => (
    <div data-testid="mock-u01" data-redirect={redirectTo ?? ''} data-ref={refCode ?? ''} />
  ),
}));

describe('Login & Auth Funnel Attribution + WCAG 2.2 AA', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, '', '/vi/login');
  });

  afterEach(() => {
    cleanup();
  });

  it('preserves window.location.search on locale switch and forwards attribution params on signUpHref', () => {
    window.history.replaceState(
      {},
      '',
      '/vi/login?ref=PARTNER88&coupon=SAVE20&tier=PREMIUM&offerId=of12&callbackUrl=%2Fdashboard%2Fbilling',
    );

    render(<LoginFormView redirectTo="/dashboard/billing" />);

    const localeBtn = screen.getByRole('button', { name: 'switchToEnglish' });
    expect(localeBtn.className).toContain('min-h-[44px]');
    fireEvent.click(localeBtn);
    expect(mockReplace).toHaveBeenCalledWith(
      '/login?ref=PARTNER88&coupon=SAVE20&tier=PREMIUM&offerId=of12&callbackUrl=%2Fdashboard%2Fbilling',
      { locale: 'en' },
    );

    const signUpLink = screen.getByRole('link', { name: 'signUp' });
    const href = signUpLink.getAttribute('href') ?? '';
    const parsed = new URL(href, 'https://example.com');
    expect(parsed.pathname).toBe('/register');
    expect(parsed.searchParams.get('next')).toBe('/dashboard/billing');
    expect(parsed.searchParams.get('ref')).toBe('PARTNER88');
    expect(parsed.searchParams.get('coupon')).toBe('SAVE20');
    expect(parsed.searchParams.get('tier')).toBe('PREMIUM');
    expect(parsed.searchParams.get('offerId')).toBe('of12');
    expect(parsed.searchParams.get('callbackUrl')).toBe('/dashboard/billing');
  });

  it('makes password visibility toggle keyboard reachable with aria-pressed and 44px touch targets', () => {
    render(<LoginFormView />);

    const toggleBtn = screen.getByRole('button', { name: 'showPassword' });
    expect(toggleBtn.getAttribute('tabindex')).toBeNull();
    expect(toggleBtn.getAttribute('aria-pressed')).toBe('false');
    expect(toggleBtn.className).toContain('min-h-[44px]');
    expect(toggleBtn.className).toContain('min-w-[44px]');

    fireEvent.click(toggleBtn);
    const hideBtn = screen.getByRole('button', { name: 'hidePassword' });
    expect(hideBtn.getAttribute('aria-pressed')).toBe('true');

    const forgotLink = screen.getByRole('link', { name: 'forgotPassword' });
    expect(forgotLink.className).toContain('min-h-[44px]');
  });

  it('sets aria-invalid and aria-describedby when login form shows an error', async () => {
    render(<LoginFormView />);

    fireEvent.click(screen.getByRole('button', { name: 'submit' }));
    const alert = await screen.findByRole('alert');
    expect(alert.getAttribute('id')).toBe('login-error');

    const emailInput = screen.getByLabelText('emailLabel');
    const passwordInput = screen.getByLabelText('passwordLabel');
    expect(emailInput.getAttribute('aria-invalid')).toBe('true');
    expect(emailInput.getAttribute('aria-describedby')).toBe('login-error');
    expect(passwordInput.getAttribute('aria-invalid')).toBe('true');
    expect(passwordInput.getAttribute('aria-describedby')).toBe('login-error');
  });

  it('LocaleLoginRoute forwards attribution params on tab=signup and validates callback safely', async () => {
    const { default: LocaleLoginRoute } = await import('@/app/[locale]/login/page');

    await expect(
      LocaleLoginRoute({
        params: Promise.resolve({ locale: 'vi' }),
        searchParams: Promise.resolve({
          tab: 'signup',
          ref: 'AFF10',
          coupon: 'LAUNCH',
          tier: 'BASIC',
          offerId: 'o9',
          next: '/dashboard/first-value',
          callbackUrl: '/dashboard/billing',
        }),
      }),
    ).rejects.toThrow('NEXT_REDIRECT:');

    const redirectUrl = mockRedirect.mock.calls[0]?.[0] as string;
    const parsed = new URL(redirectUrl, 'https://example.com');
    expect(parsed.pathname).toBe('/vi/register');
    expect(parsed.searchParams.get('ref')).toBe('AFF10');
    expect(parsed.searchParams.get('coupon')).toBe('LAUNCH');
    expect(parsed.searchParams.get('tier')).toBe('BASIC');
    expect(parsed.searchParams.get('offerId')).toBe('o9');
    expect(parsed.searchParams.get('next')).toBe('/dashboard/first-value');
    expect(parsed.searchParams.get('callbackUrl')).toBe('/dashboard/billing');

    const el = await LocaleLoginRoute({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve({
        next: '//evil.com',
        returnTo: '/dashboard/campaigns',
      }),
    });
    render(el);
    expect(screen.getByTestId('mock-login-page').getAttribute('data-redirect')).toBe(
      '/dashboard/campaigns',
    );
  });

  it('LocaleSignupRoute, LocaleRegisterRoute, and (auth)/signup pass safe callback and refCode to U01', async () => {
    const { default: LocaleSignupRoute } = await import('@/app/[locale]/signup/page');
    const { default: LocaleRegisterRoute } = await import('@/app/[locale]/register/page');
    const { default: AuthSignupRoute } = await import('@/app/(auth)/signup/page');

    const signupEl = await LocaleSignupRoute({
      searchParams: Promise.resolve({ callbackUrl: '/dashboard/setup', ref: 'REF-SIGNUP' }),
    });
    render(signupEl);
    expect(screen.getByTestId('mock-u01').getAttribute('data-redirect')).toBe('/dashboard/setup');
    expect(screen.getByTestId('mock-u01').getAttribute('data-ref')).toBe('REF-SIGNUP');
    cleanup();

    const regEl = await LocaleRegisterRoute({
      searchParams: Promise.resolve({ next: '//evil.com', redirect: '/dashboard/billing', ref: 'REF-REG' }),
    });
    render(regEl);
    expect(screen.getByTestId('mock-u01').getAttribute('data-redirect')).toBe('/dashboard/billing');
    expect(screen.getByTestId('mock-u01').getAttribute('data-ref')).toBe('REF-REG');
    cleanup();

    const authSignupEl = await AuthSignupRoute({
      searchParams: Promise.resolve({ returnTo: '/dashboard/first-value', ref: 'REF-AUTH' }),
    });
    render(authSignupEl);
    expect(screen.getByTestId('mock-u01').getAttribute('data-redirect')).toBe('/dashboard/first-value');
    expect(screen.getByTestId('mock-u01').getAttribute('data-ref')).toBe('REF-AUTH');
  });
});
