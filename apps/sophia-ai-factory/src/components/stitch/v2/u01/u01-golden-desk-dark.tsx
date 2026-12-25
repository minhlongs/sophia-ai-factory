'use client';

import { useState } from 'react';
import { Link } from '@/navigation';
import { RegisterSuccessView } from '@/components/stitch/screens/auth/register/register-success-view';
import { EmailOtpPanel } from '@/components/stitch/screens/login/form/email-otp-panel';
import type { U01GoldenViewProps } from './u01-contract';
import { U01NoSaasNoticeCard } from './u01-no-saas-notice';

interface U01DeskDarkHeaderProps {
  content: U01GoldenViewProps['content'];
  isVi: boolean;
  onSwitchLocale: U01GoldenViewProps['onSwitchLocale'];
  onToggleTheme: U01GoldenViewProps['onToggleTheme'];
}

function U01DeskDarkHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: U01DeskDarkHeaderProps) {
  return (
    <header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.4)]">
      <div className="h-16 max-w-7xl mx-auto px-6 lg:px-8 flex items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <Link className="flex items-center gap-3 shrink-0" href="/">
            <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary-container text-[20px]">neurology</span>
            </div>
            <span className="font-headline font-bold text-lg tracking-tight text-on-surface">{content.brandName}</span>
          </Link>
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            {content.navLinks.map((item) => (
              <Link
                key={item.id}
                className="min-h-[44px] inline-flex items-center text-sm text-on-surface-variant hover:text-on-surface transition-colors px-3 py-1.5 rounded-lg"
                href={item.href}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center bg-surface-container rounded-full p-1 text-xs font-mono">
            <button
              aria-pressed={isVi}
              className={isVi ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-full bg-primary text-on-primary font-semibold' : 'min-w-[44px] min-h-[44px] px-2.5 rounded-full text-on-surface-variant hover:text-on-surface'}
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
            <button
              aria-pressed={!isVi}
              className={!isVi ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-full bg-primary text-on-primary font-semibold' : 'min-w-[44px] min-h-[44px] px-2.5 rounded-full text-on-surface-variant hover:text-on-surface'}
              onClick={() => onSwitchLocale('en')}
              type="button"
            >
              EN
            </button>
          </div>
          <button
            aria-label={content.themeToggleLabel}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors"
            data-testid="u01-theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">light_mode</span>
          </button>
          <Link
            className="min-h-[44px] inline-flex items-center justify-center bg-primary text-on-primary px-5 py-2 rounded-full font-headline text-xs font-semibold hover:bg-primary-container transition-all"
            href={content.signInHref}
          >
            {content.signInLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

interface U01DeskDarkFormProps {
  content: U01GoldenViewProps['content'];
  auth: U01GoldenViewProps['auth'];
}

function U01DeskDarkForm({ content, auth }: U01DeskDarkFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  return (
    <form className="space-y-4" noValidate onSubmit={auth.handleSubmit}>
      <div className="space-y-1.5">
        <label className="block font-body text-xs font-medium text-on-surface" htmlFor="u01-dd-company">
          {content.companyLabel}
        </label>
        <input
          className="w-full min-h-[44px] bg-surface-container px-4 py-3 rounded-2xl text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary text-sm"
          id="u01-dd-company"
          onChange={(e) => auth.setFormState((p) => ({ ...p, companyName: e.target.value }))}
          placeholder={content.companyPlaceholder}
          type="text"
          value={auth.formState.companyName}
        />
      </div>

      <div className="space-y-1.5">
        <label className="block font-body text-xs font-medium text-on-surface" htmlFor="u01-dd-email">
          {content.emailLabel}
        </label>
        <input
          aria-describedby={auth.error ? 'u01-dd-error' : undefined}
          aria-invalid={Boolean(auth.error)}
          className="w-full min-h-[44px] bg-surface-container px-4 py-3 rounded-2xl text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary text-sm"
          id="u01-dd-email"
          onChange={(e) => auth.setFormState((p) => ({ ...p, email: e.target.value }))}
          placeholder={content.emailPlaceholder}
          required
          type="email"
          value={auth.formState.email}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block font-body text-xs font-medium text-on-surface" htmlFor="u01-dd-password">
            {content.passwordLabel}
          </label>
          <div className="relative">
            <input
              aria-describedby={auth.error ? 'u01-dd-error' : undefined}
              aria-invalid={Boolean(auth.error)}
              className="w-full min-h-[44px] bg-surface-container px-4 py-3 pr-12 rounded-2xl text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary text-sm"
              id="u01-dd-password"
              onChange={(e) => auth.setFormState((p) => ({ ...p, password: e.target.value }))}
              placeholder={content.passwordPlaceholder}
              required
              type={showPassword ? 'text' : 'password'}
              value={auth.formState.password}
            />
            <button
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface"
              onClick={() => setShowPassword((v) => !v)}
              type="button"
            >
              <span className="material-symbols-outlined text-lg">{showPassword ? 'visibility_off' : 'visibility'}</span>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block font-body text-xs font-medium text-on-surface" htmlFor="u01-dd-confirm">
            {content.confirmPasswordLabel}
          </label>
          <div className="relative">
            <input
              aria-describedby={auth.error ? 'u01-dd-error' : undefined}
              aria-invalid={Boolean(auth.error)}
              className="w-full min-h-[44px] bg-surface-container px-4 py-3 pr-12 rounded-2xl text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary text-sm"
              id="u01-dd-confirm"
              onChange={(e) => auth.setFormState((p) => ({ ...p, confirmPassword: e.target.value }))}
              placeholder={content.confirmPasswordPlaceholder}
              required
              type={showConfirm ? 'text' : 'password'}
              value={auth.formState.confirmPassword}
            />
            <button
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface"
              onClick={() => setShowConfirm((v) => !v)}
              type="button"
            >
              <span className="material-symbols-outlined text-lg">{showConfirm ? 'visibility_off' : 'visibility'}</span>
            </button>
          </div>
        </div>
      </div>

      <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
        <input
          checked={auth.formState.agreeTerms}
          className="w-4 h-4 mt-0.5 rounded accent-primary"
          id="u01-dd-terms"
          onChange={(e) => auth.setFormState((p) => ({ ...p, agreeTerms: e.target.checked }))}
          required
          type="checkbox"
        />
        <span className="text-xs text-on-surface-variant leading-relaxed">
          {content.termsPrefix}{' '}
          <Link className="text-primary hover:underline" href="/terms">{content.termsLinkLabel}</Link>{' '}
          {content.termsAnd}{' '}
          <Link className="text-primary hover:underline" href="/privacy">{content.privacyLinkLabel}</Link>
        </span>
      </label>

      <button
        aria-busy={auth.loading}
        className="w-full min-h-[48px] bg-primary text-on-primary py-3.5 rounded-full font-headline text-xs font-semibold hover:bg-primary-container transition-all flex items-center justify-center gap-2 shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
        disabled={auth.loading}
        type="submit"
      >
        <span>{auth.loading ? content.submittingLabel : content.submitLabel}</span>
        <span className={auth.loading ? 'material-symbols-outlined text-lg animate-spin' : 'material-symbols-outlined text-lg'}>
          {auth.loading ? 'progress_activity' : 'shield_lock'}
        </span>
      </button>
    </form>
  );
}

interface U01DeskDarkAltAuthProps {
  content: U01GoldenViewProps['content'];
  auth: U01GoldenViewProps['auth'];
  emailOtpEnabled: boolean;
}

function U01DeskDarkAltAuth({ content, auth, emailOtpEnabled }: U01DeskDarkAltAuthProps) {
  return (
    <div className={emailOtpEnabled ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3'}>
      <button
        aria-busy={auth.passkeyLoading}
        className="min-h-[44px] bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-medium rounded-full px-4 flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
        disabled={auth.passkeyLoading}
        onClick={() => void auth.handlePasskey()}
        type="button"
      >
        <span className={auth.passkeyLoading ? 'material-symbols-outlined text-base animate-spin' : 'material-symbols-outlined text-base'}>
          {auth.passkeyLoading ? 'progress_activity' : 'passkey'}
        </span>
        <span>{auth.passkeyLoading ? content.passkeyLoadingLabel : content.passkeyLabel}</span>
      </button>
      {emailOtpEnabled && (
        <button
          aria-busy={auth.otpSending}
          className="min-h-[44px] bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-medium rounded-full px-4 flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          disabled={auth.otpSending}
          onClick={() => void auth.handleSendOtp()}
          type="button"
        >
          <span className={auth.otpSending ? 'material-symbols-outlined text-base animate-spin' : 'material-symbols-outlined text-base'}>
            {auth.otpSending ? 'progress_activity' : 'mail'}
          </span>
          <span>{auth.otpSending ? content.otpSendingLabel : content.otpLabel}</span>
        </button>
      )}
    </div>
  );
}

export function U01GoldenDeskDark({
  content,
  auth,
  emailOtpEnabled,
  redirectTo,
  onSwitchLocale,
  onToggleTheme,
}: U01GoldenViewProps) {
  const isVi = content.locale === 'vi';

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased min-h-screen flex flex-col"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U01_DESK_DARK"
      data-testid="register-page"
    >
      <U01DeskDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main id="main-content" className="w-full pt-16 bg-surface flex-1">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-12 w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-center min-h-[calc(100vh-140px)]">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 bg-surface-container-high px-3.5 py-1.5 rounded-full w-fit">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span className="font-mono text-xs text-on-surface-variant uppercase tracking-wider">{content.badgeLabel}</span>
              </div>
              <h1
                className={`font-headline text-4xl font-semibold tracking-tight text-on-surface ${
                  isVi ? 'leading-[1.4]' : 'leading-[1.2]'
                }`}
              >
                {content.heroTitle}
              </h1>
              <p className="text-base text-on-surface-variant max-w-lg leading-relaxed">
                {content.heroSubtitle}
              </p>
            </div>

            <div className="bg-surface-container-low rounded-2xl p-8 border border-outline-variant/20 space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                    <span className="material-symbols-outlined text-2xl">vpn_key</span>
                  </div>
                  <div>
                    <h2 className="font-headline text-lg font-semibold text-on-surface">{content.vaultTitle}</h2>
                    <p className="text-sm text-on-surface-variant">{content.vaultSubtitle}</p>
                  </div>
                </div>
                <span className="font-mono text-xs bg-surface-container-high text-primary px-3 py-1 rounded-full">{content.vaultTag}</span>
              </div>
              <div className="space-y-3 pt-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-on-surface-variant">{content.vaultRow1Label}</span>
                  <span className="font-mono text-xs text-on-surface">{content.vaultRow1Value}</span>
                </div>
                <div className="flex justify-between items-center text-sm pt-1">
                  <span className="text-on-surface-variant">{content.vaultRow2Label}</span>
                  <span className="font-mono text-xs text-primary font-semibold">{content.vaultRow2Value}</span>
                </div>
              </div>
              <div className="pt-4 border-t border-outline-variant/20 flex flex-wrap items-center gap-4 text-sm text-on-surface-variant">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-primary text-lg">shield</span>
                  <span>{content.assurance1}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-primary text-lg">lock</span>
                  <span>{content.assurance2}</span>
                </div>
              </div>
            </div>

            <U01NoSaasNoticeCard notice={content.noSaasNotice} />
          </div>

          <div className="lg:col-span-6 flex justify-center">
            {auth.step === 'success' ? (
              <div className="w-full max-w-lg">
                <RegisterSuccessView redirectTo={redirectTo} />
              </div>
            ) : (
              <div className="w-full max-w-lg bg-surface-container-low rounded-3xl p-8 md:p-10 border border-outline-variant/20 shadow-2xl space-y-6">
                <div className="bg-surface-container p-1.5 rounded-full grid grid-cols-2 gap-1">
                  <Link
                    className="min-h-[44px] flex items-center justify-center rounded-full font-headline text-xs font-medium transition-all text-on-surface-variant hover:text-on-surface"
                    href={content.signInHref}
                  >
                    {content.signInLabel}
                  </Link>
                  <span
                    aria-current="page"
                    className="min-h-[44px] flex items-center justify-center rounded-full font-headline text-xs font-semibold bg-primary text-on-primary shadow-sm"
                  >
                    {content.createAccountLabel}
                  </span>
                </div>

                {auth.error && (
                  <div
                    id="u01-dd-error"
                    className="bg-error-container text-on-error-container p-4 rounded-2xl flex items-start gap-3"
                    role="alert"
                  >
                    <span className="material-symbols-outlined text-error text-xl shrink-0 mt-0.5">error</span>
                    <p className="text-sm font-medium">{auth.error}</p>
                  </div>
                )}

                {emailOtpEnabled && auth.otpSent && (
                  <EmailOtpPanel
                    otpCode={auth.otpCode}
                    setOtpCode={auth.setOtpCode}
                    onVerifyOtp={auth.handleVerifyOtp}
                    otpVerifying={auth.otpVerifying}
                  />
                )}

                <U01DeskDarkForm auth={auth} content={content} />

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-outline-variant/30" />
                  <span className="font-body text-[11px] font-medium text-on-surface-variant uppercase tracking-wider">{content.orDivider}</span>
                  <div className="flex-1 h-px bg-outline-variant/30" />
                </div>

                <U01DeskDarkAltAuth
                  auth={auth}
                  content={content}
                  emailOtpEnabled={emailOtpEnabled}
                />

                <p className="text-center text-xs text-on-surface-variant">
                  {content.hasAccountPrompt}{' '}
                  <Link className="text-primary font-semibold hover:underline" href={content.signInHref}>
                    {content.signInLabel}
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="w-full bg-surface-container-low py-8 border-t border-outline-variant/20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-on-surface-variant text-xs">
          <span>{content.footerCopyright}</span>
          <div className="flex gap-6">
            {content.footerLinks.map((item) => (
              <Link key={item.id} className="hover:text-on-surface transition-colors" href={item.href}>
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
