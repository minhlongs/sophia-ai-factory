import type { Dispatch, FormEvent, SetStateAction } from 'react';
import type { RegisterFormState, RegisterStep } from '@/components/stitch/screens/auth/register/types';
import { resolveRedirectTarget } from '@/components/stitch/screens/login/form/use-auth-2027-state';

export type U01Locale = 'vi' | 'en';

export interface U01NavLink {
  id: string;
  label: string;
  href: string;
}

export interface U01Content {
  locale: U01Locale;
  brandName: string;
  brandSubtitle: string;
  navLinks: U01NavLink[];
  signInHref: string;
  signInLabel: string;
  createAccountLabel: string;
  badgeLabel: string;
  heroTitle: string;
  heroSubtitle: string;
  vaultTitle: string;
  vaultSubtitle: string;
  vaultTag: string;
  vaultRow1Label: string;
  vaultRow1Value: string;
  vaultRow2Label: string;
  vaultRow2Value: string;
  assurance1: string;
  assurance2: string;
  mobileWelcomeTitle: string;
  mobileWelcomeSubtitle: string;
  companyLabel: string;
  companyPlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  confirmPasswordLabel: string;
  confirmPasswordPlaceholder: string;
  termsPrefix: string;
  termsLinkLabel: string;
  termsAnd: string;
  privacyLinkLabel: string;
  submitLabel: string;
  submittingLabel: string;
  orDivider: string;
  passkeyLabel: string;
  passkeyLoadingLabel: string;
  otpLabel: string;
  otpSendingLabel: string;
  hasAccountPrompt: string;
  securityNotice: string;
  footerCopyright: string;
  footerLinks: U01NavLink[];
  themeToggleLabel: string;
}

export interface U01AuthState {
  step: RegisterStep;
  formState: RegisterFormState;
  setFormState: Dispatch<SetStateAction<RegisterFormState>>;
  loading: boolean;
  error: string | null;
  passkeyLoading: boolean;
  otpSending: boolean;
  otpSent: boolean;
  otpCode: string;
  setOtpCode: Dispatch<SetStateAction<string>>;
  otpVerifying: boolean;
  handleSubmit: (e: FormEvent) => Promise<void>;
  handleSendOtp: () => Promise<void>;
  handleVerifyOtp: () => Promise<void>;
  handlePasskey: () => Promise<void>;
}

export interface U01GoldenViewProps {
  content: U01Content;
  auth: U01AuthState;
  emailOtpEnabled: boolean;
  redirectTo?: string;
  onSwitchLocale: (next: U01Locale) => void;
  onToggleTheme: () => void;
}

export function buildU01Content(
  locale: U01Locale,
  redirectTo?: string,
  refCode?: string,
): U01Content {
  const signInParams = new URLSearchParams();
  if (redirectTo) {
    signInParams.set('next', resolveRedirectTarget(redirectTo));
  }
  if (refCode) {
    signInParams.set('ref', refCode);
  }
  const signInQs = signInParams.toString();
  const signInHref = signInQs ? `/login?${signInQs}` : '/login';

  if (locale === 'vi') {
    return {
      locale: 'vi',
      brandName: 'Sophia AI Factory',
      brandSubtitle: 'BYOK Tự chủ',
      navLinks: [
        { id: 'overview', label: 'Tổng quan', href: '/' },
        { id: 'features', label: 'Tính năng', href: '/features' },
        { id: 'pricing', label: 'Bảng giá', href: '/pricing' },
        { id: 'guide', label: 'Hướng dẫn', href: '/guide' },
      ],
      signInHref,
      signInLabel: 'Đăng nhập',
      createAccountLabel: 'Tạo tài khoản',
      badgeLabel: 'Két khóa BYOK AES-256-GCM',
      heroTitle: 'Khởi tạo Xưởng Video AI tự chủ của riêng bạn.',
      heroSubtitle:
        'Đăng ký tài khoản để thiết lập khóa API của riêng bạn (OpenRouter, ElevenLabs, D-ID) và vận hành dây chuyền video AI tự động.',
      vaultTitle: 'Két bảo mật BYOK',
      vaultSubtitle: 'Mã hóa đầu cuối trên hạ tầng Cloudflare Edge',
      vaultTag: 'BYOK',
      vaultRow1Label: 'Chính sách khóa API',
      vaultRow1Value: 'Khách hàng toàn quyền kiểm soát',
      vaultRow2Label: 'Xác thực phiên',
      vaultRow2Value: 'Better Auth + CSRF',
      assurance1: 'Mã hóa AES-256-GCM',
      assurance2: 'Không lưu khóa dạng văn bản thuần',
      mobileWelcomeTitle: 'Tạo tài khoản Studio',
      mobileWelcomeSubtitle: 'Bắt đầu vận hành quy trình video AI tự động với khóa BYOK của bạn.',
      companyLabel: 'Tên doanh nghiệp hoặc Studio',
      companyPlaceholder: 'VD: Minh Long Media',
      emailLabel: 'Email công việc',
      emailPlaceholder: 'ban@doanhnghiep.com',
      passwordLabel: 'Mật khẩu',
      passwordPlaceholder: 'Tối thiểu 8 ký tự',
      confirmPasswordLabel: 'Xác nhận mật khẩu',
      confirmPasswordPlaceholder: 'Nhập lại mật khẩu',
      termsPrefix: 'Tôi đồng ý với',
      termsLinkLabel: 'Điều khoản dịch vụ',
      termsAnd: 'và',
      privacyLinkLabel: 'Chính sách bảo mật',
      submitLabel: 'Tạo tài khoản Studio',
      submittingLabel: 'Đang khởi tạo tài khoản…',
      orDivider: 'hoặc tiếp tục với',
      passkeyLabel: 'Đăng nhập bằng Passkey',
      passkeyLoadingLabel: 'Đang xác thực Passkey…',
      otpLabel: 'Gửi mã OTP qua Email',
      otpSendingLabel: 'Đang gửi mã OTP…',
      hasAccountPrompt: 'Đã có tài khoản?',
      securityNotice: 'Bảo vệ bởi giao thức xác thực Better Auth và mã hóa khóa BYOK.',
      footerCopyright: `© ${new Date().getFullYear()} Sophia AI Factory. Bảo lưu mọi quyền.`,
      footerLinks: [
        { id: 'privacy', label: 'Bảo mật', href: '/privacy' },
        { id: 'terms', label: 'Điều khoản', href: '/terms' },
        { id: 'guide', label: 'Hướng dẫn', href: '/guide' },
      ],
      themeToggleLabel: 'Đổi giao diện Sáng/Tối',
    };
  }

  return {
    locale: 'en',
    brandName: 'Sophia AI Factory',
    brandSubtitle: 'Governed BYOK',
    navLinks: [
      { id: 'overview', label: 'Overview', href: '/' },
      { id: 'features', label: 'Features', href: '/features' },
      { id: 'pricing', label: 'Pricing', href: '/pricing' },
      { id: 'guide', label: 'Guide', href: '/guide' },
    ],
    signInHref,
    signInLabel: 'Sign In',
    createAccountLabel: 'Create Account',
    badgeLabel: 'AES-256-GCM BYOK Vault Ready',
    heroTitle: 'Initialize Your Sovereign AI Video Studio.',
    heroSubtitle:
      'Create your account to configure Bring-Your-Own-Key credentials (OpenRouter, ElevenLabs, D-ID) and run automated video workflows.',
    vaultTitle: 'BYOK Cryptographic Vault',
    vaultSubtitle: 'Encrypted storage on Cloudflare Edge infrastructure',
    vaultTag: 'BYOK',
    vaultRow1Label: 'API Key Ownership',
    vaultRow1Value: '100% Customer-Controlled',
    vaultRow2Label: 'Session Protection',
    vaultRow2Value: 'Better Auth + CSRF',
    assurance1: 'AES-256-GCM Encrypted',
    assurance2: 'Zero Plaintext Key Storage',
    mobileWelcomeTitle: 'Create Studio Account',
    mobileWelcomeSubtitle: 'Start orchestrating automated AI video workflows with your own keys.',
    companyLabel: 'Company or Studio Name',
    companyPlaceholder: 'e.g. Sophia Media Studio',
    emailLabel: 'Work Email',
    emailPlaceholder: 'you@company.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'At least 8 characters',
    confirmPasswordLabel: 'Confirm Password',
    confirmPasswordPlaceholder: 'Re-enter your password',
    termsPrefix: 'I agree to the',
    termsLinkLabel: 'Terms of Service',
    termsAnd: 'and',
    privacyLinkLabel: 'Privacy Policy',
    submitLabel: 'Create Studio Account',
    submittingLabel: 'Creating account…',
    orDivider: 'or continue with',
    passkeyLabel: 'Continue with Passkey',
    passkeyLoadingLabel: 'Authenticating with Passkey…',
    otpLabel: 'Send Email OTP',
    otpSendingLabel: 'Sending Email OTP…',
    hasAccountPrompt: 'Already have an account?',
    securityNotice: 'Protected by Better Auth session security and BYOK vault encryption.',
    footerCopyright: `© ${new Date().getFullYear()} Sophia AI Factory. All rights reserved.`,
    footerLinks: [
      { id: 'privacy', label: 'Privacy Policy', href: '/privacy' },
      { id: 'terms', label: 'Terms of Service', href: '/terms' },
      { id: 'guide', label: 'Guide', href: '/guide' },
    ],
    themeToggleLabel: 'Toggle light/dark theme',
  };
}
