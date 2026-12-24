// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { buildU01Content, type U01AuthState } from '../u01-contract';
import { U01GoldenDeskDark } from '../u01-golden-desk-dark';
import { U01GoldenDeskLight } from '../u01-golden-desk-light';
import { U01GoldenMobDark } from '../u01-golden-mob-dark';
import { U01GoldenMobLight } from '../u01-golden-mob-light';

vi.mock('@/navigation', () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

vi.mock('@/components/stitch/screens/auth/register/register-success-view', () => ({
  RegisterSuccessView: () => <div data-testid="register-success" />,
}));

vi.mock('@/components/stitch/screens/login/form/email-otp-panel', () => ({
  EmailOtpPanel: () => <div data-testid="otp-panel" />,
}));

function createAuthState(error: string | null = null): U01AuthState {
  return {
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
    error,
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
  };
}

describe('U01 WCAG 2.2 AA & Contract', () => {
  afterEach(() => {
    cleanup();
  });

  it('uses Sophia Media Studio placeholder and preserves next & ref on signInHref', () => {
    const enContent = buildU01Content('en', '/dashboard/first-value', 'PARTNER9');
    expect(enContent.companyPlaceholder).toBe('e.g. Sophia Media Studio');
    expect(enContent.companyPlaceholder).not.toContain('Acme');
    expect(enContent.signInHref).toBe('/login?next=%2Fdashboard%2Ffirst-value&ref=PARTNER9');
  });

  it.each([
    ['DeskDark', U01GoldenDeskDark, 'u01-dd-error'],
    ['DeskLight', U01GoldenDeskLight, 'u01-dl-error'],
    ['MobDark', U01GoldenMobDark, 'u01-md-error'],
    ['MobLight', U01GoldenMobLight, 'u01-ml-error'],
  ] as const)('%s renders main#main-content and links error alert to inputs', (_name, Component, errorId) => {
    const content = buildU01Content('en');
    const auth = createAuthState('Email is already registered');

    render(
      <Component
        auth={auth}
        content={content}
        emailOtpEnabled={true}
        onSwitchLocale={vi.fn()}
        onToggleTheme={vi.fn()}
      />,
    );

    expect(screen.getByRole('main').getAttribute('id')).toBe('main-content');

    const alert = screen.getByRole('alert');
    expect(alert.getAttribute('id')).toBe(errorId);

    const emailInput = screen.getByLabelText(content.emailLabel);
    const passwordInput = screen.getByLabelText(content.passwordLabel);
    const confirmInput = screen.getByLabelText(content.confirmPasswordLabel);

    for (const input of [emailInput, passwordInput, confirmInput]) {
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(input.getAttribute('aria-describedby')).toBe(errorId);
    }
  });

  it('enforces Vietnamese diacritic leading-[1.4] on desktop hero headings', () => {
    const viContent = buildU01Content('vi');
    const enContent = buildU01Content('en');
    const auth = createAuthState(null);

    render(
      <U01GoldenDeskDark
        auth={auth}
        content={viContent}
        emailOtpEnabled={true}
        onSwitchLocale={vi.fn()}
        onToggleTheme={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('leading-[1.4]');
    cleanup();

    render(
      <U01GoldenDeskLight
        auth={auth}
        content={viContent}
        emailOtpEnabled={true}
        onSwitchLocale={vi.fn()}
        onToggleTheme={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('leading-[1.4]');
    cleanup();

    render(
      <U01GoldenDeskDark
        auth={auth}
        content={enContent}
        emailOtpEnabled={true}
        onSwitchLocale={vi.fn()}
        onToggleTheme={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('leading-[1.2]');
  });
});
