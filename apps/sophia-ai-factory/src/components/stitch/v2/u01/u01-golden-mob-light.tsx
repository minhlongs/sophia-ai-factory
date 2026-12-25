'use client';

import { useState } from 'react';
import { Link } from '@/navigation';
import { RegisterSuccessView } from '@/components/stitch/screens/auth/register/register-success-view';
import { EmailOtpPanel } from '@/components/stitch/screens/login/form/email-otp-panel';
import type { U01GoldenViewProps } from './u01-contract';
import { U01NoSaasNoticeCard } from './u01-no-saas-notice';

interface U01MobLightHeaderProps {
  content: U01GoldenViewProps['content'];
  isVi: boolean;
  onSwitchLocale: U01GoldenViewProps['onSwitchLocale'];
  onToggleTheme: U01GoldenViewProps['onToggleTheme'];
}

function U01MobLightHeader({
  content,
  isVi,
  onSwitchLocale,
  onToggleTheme,
}: U01MobLightHeaderProps) {
  return (
    <header className="sticky top-0 inset-x-0 z-40 bg-surface/80 backdrop-blur-xl">
      <div className="h-16 px-4 flex items-center justify-between">
        <Link className="flex items-center gap-2.5" href="/">
          <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary-container text-[20px]">neurology</span>
          </div>
          <span className="font-headline text-base text-on-surface font-semibold">{content.brandName}</span>
        </Link>
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-surface-container rounded-full p-0.5 border border-outline-variant/30">
            <button
              aria-pressed={isVi}
              className={isVi ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-full text-xs font-mono font-medium bg-primary text-on-primary' : 'min-w-[44px] min-h-[44px] px-2.5 rounded-full text-xs font-mono font-medium text-on-surface-variant'}
              onClick={() => onSwitchLocale('vi')}
              type="button"
            >
              VI
            </button>
            <button
              aria-pressed={!isVi}
              className={!isVi ? 'min-w-[44px] min-h-[44px] px-2.5 rounded-full text-xs font-mono font-medium bg-primary text-on-primary' : 'min-w-[44px] min-h-[44px] px-2.5 rounded-full text-xs font-mono font-medium text-on-surface-variant'}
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
            <span className="material-symbols-outlined text-[20px]">dark_mode</span>
          </button>
        </div>
      </div>
    </header>
  );
}

interface U01MobLightFormProps {
  content: U01GoldenViewProps['content'];
  auth: U01GoldenViewProps['auth'];
}

function U01MobLightForm({ content, auth }: U01MobLightFormProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form className="flex flex-col gap-3.5" noValidate onSubmit={auth.handleSubmit}>
      <div className="flex flex-col gap-1">
        <label className="font-body text-xs font-medium text-on-surface-variant" htmlFor="u01-ml-company">
          {content.companyLabel}
        </label>
        <div className="flex items-center bg-surface min-h-[48px] rounded-xl px-3.5 focus-within:ring-2 focus-within:ring-primary-container">
          <span className="material-symbols-outlined text-outline mr-2 text-lg">person</span>
          <input
            className="w-full bg-transparent text-on-surface text-sm focus:outline-none"
            id="u01-ml-company"
            onChange={(e) => auth.setFormState((p) => ({ ...p, companyName: e.target.value }))}
            placeholder={content.companyPlaceholder}
            type="text"
            value={auth.formState.companyName}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="font-body text-xs font-medium text-on-surface-variant" htmlFor="u01-ml-email">
          {content.emailLabel}
        </label>
        <div className="flex items-center bg-surface min-h-[48px] rounded-xl px-3.5 focus-within:ring-2 focus-within:ring-primary-container">
          <span className="material-symbols-outlined text-outline mr-2 text-lg">mail</span>
          <input
            aria-describedby={auth.error ? 'u01-ml-error' : undefined}
            aria-invalid={Boolean(auth.error)}
            className="w-full bg-transparent text-on-surface text-sm focus:outline-none"
            id="u01-ml-email"
            onChange={(e) => auth.setFormState((p) => ({ ...p, email: e.target.value }))}
            placeholder={content.emailPlaceholder}
            required
            type="email"
            value={auth.formState.email}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="font-body text-xs font-medium text-on-surface-variant" htmlFor="u01-ml-password">
          {content.passwordLabel}
        </label>
        <div className="flex items-center bg-surface min-h-[48px] rounded-xl pl-3.5 pr-1 focus-within:ring-2 focus-within:ring-primary-container">
          <span className="material-symbols-outlined text-outline mr-2 text-lg">lock</span>
          <input
            aria-describedby={auth.error ? 'u01-ml-error' : undefined}
            aria-invalid={Boolean(auth.error)}
            className="w-full bg-transparent text-on-surface text-sm focus:outline-none"
            id="u01-ml-password"
            onChange={(e) => auth.setFormState((p) => ({ ...p, password: e.target.value }))}
            placeholder={content.passwordPlaceholder}
            required
            type={showPassword ? 'text' : 'password'}
            value={auth.formState.password}
          />
          <button
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-outline hover:text-on-surface"
            onClick={() => setShowPassword((v) => !v)}
            type="button"
          >
            <span className="material-symbols-outlined text-lg">{showPassword ? 'visibility_off' : 'visibility'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="font-body text-xs font-medium text-on-surface-variant" htmlFor="u01-ml-confirm">
          {content.confirmPasswordLabel}
        </label>
        <div className="flex items-center bg-surface min-h-[48px] rounded-xl px-3.5 focus-within:ring-2 focus-within:ring-primary-container">
          <span className="material-symbols-outlined text-outline mr-2 text-lg">lock</span>
          <input
            aria-describedby={auth.error ? 'u01-ml-error' : undefined}
            aria-invalid={Boolean(auth.error)}
            className="w-full bg-transparent text-on-surface text-sm focus:outline-none"
            id="u01-ml-confirm"
            onChange={(e) => auth.setFormState((p) => ({ ...p, confirmPassword: e.target.value }))}
            placeholder={content.confirmPasswordPlaceholder}
            required
            type={showPassword ? 'text' : 'password'}
            value={auth.formState.confirmPassword}
          />
        </div>
      </div>

      <label className="flex items-start gap-2 pt-1 cursor-pointer">
        <input
          checked={auth.formState.agreeTerms}
          className="w-4 h-4 mt-0.5 rounded accent-primary"
          id="u01-ml-terms"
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
        className="w-full min-h-[48px] bg-primary text-on-primary font-headline font-semibold text-sm rounded-xl flex items-center justify-center gap-2 hover:opacity-95 transition-all shadow-md disabled:opacity-60"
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

interface U01MobLightAltAuthProps {
  content: U01GoldenViewProps['content'];
  auth: U01GoldenViewProps['auth'];
  emailOtpEnabled: boolean;
}

function U01MobLightAltAuth({ content, auth, emailOtpEnabled }: U01MobLightAltAuthProps) {
  return (
    <div className="flex flex-col gap-2">
      <button
        aria-busy={auth.passkeyLoading}
        className="w-full min-h-[44px] bg-surface text-on-surface text-xs font-medium rounded-xl flex items-center justify-center gap-2 hover:bg-surface-container transition-all shadow-sm disabled:opacity-60"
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
          className="w-full min-h-[44px] bg-surface text-on-surface text-xs font-medium rounded-xl flex items-center justify-center gap-2 hover:bg-surface-container transition-all shadow-sm disabled:opacity-60"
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

export function U01GoldenMobLight({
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
      className="bg-surface text-on-surface font-body antialiased flex flex-col min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U01_MOB_LIGHT"
      data-testid="register-page"
    >
      <U01MobLightHeader
        content={content}
        isVi={isVi}
        onSwitchLocale={onSwitchLocale}
        onToggleTheme={onToggleTheme}
      />

      <main id="main-content" className="flex flex-col flex-1 w-full px-4 py-6 bg-surface items-center justify-center">
        {auth.step === 'success' ? (
          <div className="w-full max-w-sm">
            <RegisterSuccessView redirectTo={redirectTo} />
          </div>
        ) : (
          <div className="w-full max-w-sm bg-surface-container-low rounded-2xl p-6 flex flex-col gap-4 shadow-lg">
            <div className="flex flex-col items-center text-center gap-1">
              <h1 className={`font-headline text-2xl text-on-surface font-semibold ${isVi ? 'leading-[1.4]' : ''}`}>{content.mobileWelcomeTitle}</h1>
              <p className="text-xs text-on-surface-variant">{content.mobileWelcomeSubtitle}</p>
            </div>

            <U01NoSaasNoticeCard compact notice={content.noSaasNotice} />

            <div className="flex bg-surface-container p-1 rounded-xl w-full">
              <Link
                className="flex-1 min-h-[44px] flex items-center justify-center text-xs font-headline rounded-lg font-medium text-on-surface-variant hover:text-on-surface transition-all"
                href={content.signInHref}
              >
                {content.signInLabel}
              </Link>
              <span
                aria-current="page"
                className="flex-1 min-h-[44px] flex items-center justify-center text-xs font-headline rounded-lg font-semibold bg-primary text-on-primary shadow-sm"
              >
                {content.createAccountLabel}
              </span>
            </div>

            {auth.error && (
              <div
                id="u01-ml-error"
                className="bg-error-container text-on-error-container p-3.5 rounded-xl flex items-start gap-2.5"
                role="alert"
              >
                <span className="material-symbols-outlined text-error text-lg shrink-0 mt-0.5">error</span>
                <p className="text-xs font-medium">{auth.error}</p>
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

            <U01MobLightForm auth={auth} content={content} />

            <div className="flex items-center gap-3 my-1">
              <div className="flex-1 h-px bg-outline-variant/30" />
              <span className="font-body text-[11px] font-medium text-outline uppercase">{content.orDivider}</span>
              <div className="flex-1 h-px bg-outline-variant/30" />
            </div>

            <U01MobLightAltAuth
              auth={auth}
              content={content}
              emailOtpEnabled={emailOtpEnabled}
            />

            <p className="text-center text-outline text-xs">{content.securityNotice}</p>
          </div>
        )}
      </main>
    </div>
  );
}
