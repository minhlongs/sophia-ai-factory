'use client';

import { useState } from 'react';
import { Link } from '@/navigation';
import { RegisterSuccessView } from '@/components/stitch/screens/auth/register/register-success-view';
import { EmailOtpPanel } from '@/components/stitch/screens/login/form/email-otp-panel';
import type { U01GoldenViewProps } from './u01-contract';
import { U01NoSaasNoticeCard } from './u01-no-saas-notice';

interface U01MobDarkHeaderProps {
  content: U01GoldenViewProps['content'];
  isVi: boolean;
  onSwitchLocale: U01GoldenViewProps['onSwitchLocale'];
  onToggleTheme: U01GoldenViewProps['onToggleTheme'];
}

function U01MobDarkHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: U01MobDarkHeaderProps) {
  return (
    <header className="w-full px-4 py-3 flex items-center justify-between bg-surface/80 backdrop-blur-xl sticky top-0 z-40">
      <Link className="flex items-center gap-2.5" href="/">
        <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
          <span className="material-symbols-outlined text-on-primary-container text-[20px]">neurology</span>
        </div>
        <span className="font-headline font-semibold text-base text-on-surface">{content.brandName}</span>
      </Link>
      <div className="flex items-center gap-2">
        <div className="flex items-center bg-surface-container rounded-full p-1 border border-outline-variant/20">
          <button
            aria-pressed={isVi}
            className={isVi ? 'min-w-[44px] min-h-[44px] px-2.5 text-xs font-mono rounded-full bg-primary text-on-primary font-semibold' : 'min-w-[44px] min-h-[44px] px-2.5 text-xs font-mono text-on-surface-variant'}
            onClick={() => onSwitchLocale('vi')}
            type="button"
          >
            VI
          </button>
          <button
            aria-pressed={!isVi}
            className={!isVi ? 'min-w-[44px] min-h-[44px] px-2.5 text-xs font-mono rounded-full bg-primary text-on-primary font-semibold' : 'min-w-[44px] min-h-[44px] px-2.5 text-xs font-mono text-on-surface-variant'}
            onClick={() => onSwitchLocale('en')}
            type="button"
          >
            EN
          </button>
        </div>
        <button
          aria-label={content.themeToggleLabel}
          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface"
          data-testid="u01-theme-toggle"
          onClick={onToggleTheme}
          type="button"
        >
          <span className="material-symbols-outlined text-[20px]">light_mode</span>
        </button>
      </div>
    </header>
  );
}

interface U01MobDarkFormProps {
  content: U01GoldenViewProps['content'];
  auth: U01GoldenViewProps['auth'];
}

function U01MobDarkForm({ content, auth }: U01MobDarkFormProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form className="flex flex-col gap-3.5" noValidate onSubmit={auth.handleSubmit}>
      <div className="flex flex-col gap-1">
        <label className="text-xs font-body font-medium text-on-surface-variant" htmlFor="u01-md-company">
          {content.companyLabel}
        </label>
        <input
          className="w-full min-h-[48px] px-4 bg-surface-container rounded-xl text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          id="u01-md-company"
          onChange={(e) => auth.setFormState((p) => ({ ...p, companyName: e.target.value }))}
          placeholder={content.companyPlaceholder}
          type="text"
          value={auth.formState.companyName}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs font-body font-medium text-on-surface-variant" htmlFor="u01-md-email">
          {content.emailLabel}
        </label>
        <input
          aria-describedby={auth.error ? 'u01-md-error' : undefined}
          aria-invalid={Boolean(auth.error)}
          className="w-full min-h-[48px] px-4 bg-surface-container rounded-xl text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          id="u01-md-email"
          onChange={(e) => auth.setFormState((p) => ({ ...p, email: e.target.value }))}
          placeholder={content.emailPlaceholder}
          required
          type="email"
          value={auth.formState.email}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs font-body font-medium text-on-surface-variant" htmlFor="u01-md-password">
          {content.passwordLabel}
        </label>
        <div className="relative flex items-center bg-surface-container rounded-xl focus-within:ring-2 focus-within:ring-primary">
          <input
            aria-describedby={auth.error ? 'u01-md-error' : undefined}
            aria-invalid={Boolean(auth.error)}
            className="w-full min-h-[48px] px-4 bg-transparent text-on-surface text-sm focus:outline-none"
            id="u01-md-password"
            onChange={(e) => auth.setFormState((p) => ({ ...p, password: e.target.value }))}
            placeholder={content.passwordPlaceholder}
            required
            type={showPassword ? 'text' : 'password'}
            value={auth.formState.password}
          />
          <button
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-on-surface-variant"
            onClick={() => setShowPassword((v) => !v)}
            type="button"
          >
            <span className="material-symbols-outlined text-xl">{showPassword ? 'visibility_off' : 'visibility'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs font-body font-medium text-on-surface-variant" htmlFor="u01-md-confirm">
          {content.confirmPasswordLabel}
        </label>
        <input
          aria-describedby={auth.error ? 'u01-md-error' : undefined}
          aria-invalid={Boolean(auth.error)}
          className="w-full min-h-[48px] px-4 bg-surface-container rounded-xl text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          id="u01-md-confirm"
          onChange={(e) => auth.setFormState((p) => ({ ...p, confirmPassword: e.target.value }))}
          placeholder={content.confirmPasswordPlaceholder}
          required
          type={showPassword ? 'text' : 'password'}
          value={auth.formState.confirmPassword}
        />
      </div>

      <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
        <input
          checked={auth.formState.agreeTerms}
          className="w-4 h-4 mt-0.5 rounded accent-primary"
          id="u01-md-terms"
          onChange={(e) => auth.setFormState((p) => ({ ...p, agreeTerms: e.target.checked }))}
          required
          type="checkbox"
        />
        <span className="text-xs text-on-surface-variant leading-relaxed">
          {content.termsPrefix}{' '}
          <Link className="text-primary underline" href="/terms">{content.termsLinkLabel}</Link>{' '}
          {content.termsAnd}{' '}
          <Link className="text-primary underline" href="/privacy">{content.privacyLinkLabel}</Link>
        </span>
      </label>

      <button
        aria-busy={auth.loading}
        className="w-full min-h-[48px] bg-primary text-on-primary font-headline font-semibold text-sm rounded-xl flex items-center justify-center gap-2 hover:opacity-95 transition-all shadow-lg disabled:opacity-60"
        disabled={auth.loading}
        type="submit"
      >
        <span>{auth.loading ? content.submittingLabel : content.submitLabel}</span>
        <span className={auth.loading ? 'material-symbols-outlined text-lg animate-spin' : 'material-symbols-outlined text-lg'}>
          {auth.loading ? 'progress_activity' : 'arrow_forward'}
        </span>
      </button>
    </form>
  );
}

interface U01MobDarkAltAuthProps {
  content: U01GoldenViewProps['content'];
  auth: U01GoldenViewProps['auth'];
  emailOtpEnabled: boolean;
}

function U01MobDarkAltAuth({ content, auth, emailOtpEnabled }: U01MobDarkAltAuthProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <button
        aria-busy={auth.passkeyLoading}
        className="w-full min-h-[48px] bg-surface-container hover:bg-surface-container-high text-on-surface text-sm font-medium rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
        disabled={auth.passkeyLoading}
        onClick={() => void auth.handlePasskey()}
        type="button"
      >
        <span className={auth.passkeyLoading ? 'material-symbols-outlined text-lg animate-spin' : 'material-symbols-outlined text-lg'}>
          {auth.passkeyLoading ? 'progress_activity' : 'passkey'}
        </span>
        <span>{auth.passkeyLoading ? content.passkeyLoadingLabel : content.passkeyLabel}</span>
      </button>
      {emailOtpEnabled && (
        <button
          aria-busy={auth.otpSending}
          className="w-full min-h-[48px] bg-surface-container hover:bg-surface-container-high text-on-surface text-sm font-medium rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          disabled={auth.otpSending}
          onClick={() => void auth.handleSendOtp()}
          type="button"
        >
          <span className={auth.otpSending ? 'material-symbols-outlined text-lg animate-spin' : 'material-symbols-outlined text-lg'}>
            {auth.otpSending ? 'progress_activity' : 'mail'}
          </span>
          <span>{auth.otpSending ? content.otpSendingLabel : content.otpLabel}</span>
        </button>
      )}
    </div>
  );
}

export function U01GoldenMobDark({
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
      className="bg-surface font-body text-on-surface antialiased flex flex-col min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U01_MOB_DARK"
      data-testid="register-page"
    >
      <U01MobDarkHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main id="main-content" className="flex flex-col flex-1 w-full px-4 py-4 bg-surface">
        <div className="flex flex-col w-full max-w-md mx-auto">
          <div className="flex items-center bg-surface-container rounded-xl p-1 mb-6">
            <Link
              className="flex-1 min-h-[44px] flex items-center justify-center text-xs font-headline rounded-lg text-on-surface-variant hover:text-on-surface transition-all"
              href={content.signInHref}
            >
              {content.signInLabel}
            </Link>
            <span
              aria-current="page"
              className="flex-1 min-h-[44px] flex items-center justify-center text-xs font-headline font-semibold rounded-lg bg-primary text-on-primary shadow-sm"
            >
              {content.createAccountLabel}
            </span>
          </div>

          <div className="mb-6 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-2">
              <span className="material-symbols-outlined text-2xl">neurology</span>
            </div>
            <h1 className={`font-headline text-2xl font-bold text-on-surface mb-1 ${isVi ? 'leading-[1.4]' : ''}`}>{content.mobileWelcomeTitle}</h1>
            <p className="text-sm text-on-surface-variant">{content.mobileWelcomeSubtitle}</p>
          </div>

          <U01NoSaasNoticeCard compact notice={content.noSaasNotice} />

          {auth.step === 'success' ? (
            <RegisterSuccessView redirectTo={redirectTo} />
          ) : (
            <>
              {auth.error && (
                <div
                  id="u01-md-error"
                  className="mb-4 bg-error-container text-on-error-container p-3.5 rounded-xl flex items-start gap-2.5"
                  role="alert"
                >
                  <span className="material-symbols-outlined text-error text-lg shrink-0 mt-0.5">error</span>
                  <p className="text-xs font-medium">{auth.error}</p>
                </div>
              )}

              {emailOtpEnabled && auth.otpSent && (
                <div className="mb-4">
                  <EmailOtpPanel
                    otpCode={auth.otpCode}
                    setOtpCode={auth.setOtpCode}
                    onVerifyOtp={auth.handleVerifyOtp}
                    otpVerifying={auth.otpVerifying}
                  />
                </div>
              )}

              <U01MobDarkForm auth={auth} content={content} />

              <div className="flex items-center my-5">
                <div className="flex-1 h-px bg-outline-variant/30" />
                <span className="px-3 font-body text-[11px] font-medium text-on-surface-variant uppercase tracking-wider">{content.orDivider}</span>
                <div className="flex-1 h-px bg-outline-variant/30" />
              </div>

              <U01MobDarkAltAuth
                auth={auth}
                content={content}
                emailOtpEnabled={emailOtpEnabled}
              />
            </>
          )}

          <div className="mt-8 pb-6 text-center flex flex-col gap-1.5">
            <p className="font-body text-[11px] text-on-surface-variant">{content.footerCopyright}</p>
          </div>
        </div>
      </main>
    </div>
  );
}
