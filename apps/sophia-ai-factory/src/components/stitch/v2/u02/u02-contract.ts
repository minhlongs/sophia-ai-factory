import type { ReactNode } from 'react';

export type U02Locale = 'vi' | 'en';
export type U02RecoveryStep = 'request' | 'confirm' | 'success';

export interface U02StepMeta {
  index: 1 | 2 | 3;
  code: '01' | '02' | '03';
  badge: string;
  title: string;
}

export interface U02NavLink {
  id: string;
  label: string;
  href: string;
}

export interface U02SecurityHighlight {
  id: string;
  icon: string;
  tone: 'primary' | 'secondary';
  title: string;
  description: string;
}

export interface U02Content {
  locale: U02Locale;
  brandTitle: string;
  brandBadge: string;
  statusLabel: string;
  navLinks: U02NavLink[];
  signInLabel: string;
  backToSignInLabel: string;
  protocolBadge: string;
  overline: string;
  title: string;
  subtitle: string;
  stepBadge: string;
  stepTitle: string;
  steps: Record<U02RecoveryStep, U02StepMeta>;
  trustNoticeTitle: string;
  trustNoticeBody: string;
  guidanceTipLabel: string;
  guidanceTipBody: string;
  securityDeskLabel: string;
  securityDeskStatus: string;
  contactSecOpsLabel: string;
  supportCardTitle: string;
  supportCardBody: string;
  highlights: U02SecurityHighlight[];
  enclaveLabel: string;
  tlsLabel: string;
  footerCopyright: string;
  privacyLabel: string;
  termsLabel: string;
  supportLabel: string;
  rememberedKeyLabel: string;
  toggleThemeLabel: string;
}

export interface U02GoldenViewProps {
  content: U02Content;
  activeStep?: U02RecoveryStep;
  onSwitchLocale: (next: U02Locale) => void;
  onToggleTheme: () => void;
  formSlot: ReactNode;
}

export function buildU02Content(locale: U02Locale): U02Content {
  const isVi = locale === 'vi';

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandBadge: isVi ? 'Khôi phục' : 'Factory',
    statusLabel: isVi ? 'Trạng thái: Bình thường' : 'Status: Normal',
    navLinks: [
      { id: 'overview', label: isVi ? 'Tổng quan' : 'Overview', href: '/' },
      { id: 'features', label: isVi ? 'Tính năng' : 'Features', href: '/features' },
      { id: 'pricing', label: isVi ? 'Bảng giá' : 'Pricing', href: '/pricing' },
      { id: 'guide', label: isVi ? 'Hướng dẫn' : 'Documentation', href: '/guide' },
    ],
    signInLabel: isVi ? 'Đăng nhập' : 'Sign In',
    backToSignInLabel: isVi ? 'Quay lại Đăng nhập' : 'Back to Sign In',
    protocolBadge: 'SEC-PROTOCOL 2.4',
    overline: isVi ? 'Cổng Khôi Phục Mã Hóa' : 'Cryptographic Recovery Portal',
    title: isVi ? 'Khôi phục Tài khoản' : 'Account Recovery',
    subtitle: isVi
      ? 'Nhập email đã đăng ký để nhận mã xác thực OTP 6 chữ số và đặt lại mật khẩu an toàn.'
      : 'Enter your registered email to receive a 6-digit OTP verification code and reset your password securely.',
    stepBadge: isVi ? 'Bước 1 / 3' : 'Step 1 of 3',
    stepTitle: isVi ? 'Xác minh Danh tính' : 'Verify Identity',
    steps: {
      request: {
        index: 1,
        code: '01',
        badge: isVi ? 'Bước 1 / 3' : 'Step 1 of 3',
        title: isVi ? 'Xác minh Danh tính' : 'Verify Identity',
      },
      confirm: {
        index: 2,
        code: '02',
        badge: isVi ? 'Bước 2 / 3' : 'Step 2 of 3',
        title: isVi ? 'Nhập OTP & Mật khẩu mới' : 'Verify OTP & New Password',
      },
      success: {
        index: 3,
        code: '03',
        badge: isVi ? 'Bước 3 / 3' : 'Step 3 of 3',
        title: isVi ? 'Hoàn tất Khôi phục' : 'Recovery Complete',
      },
    },
    trustNoticeTitle: isVi ? 'Xác thực Zero-Knowledge' : 'Zero-Knowledge Verification',
    trustNoticeBody: isVi
      ? 'Mã OTP chỉ có hiệu lực trong thời gian ngắn và được gửi trực tiếp tới email tài khoản của bạn.'
      : 'Verification OTP codes expire shortly and are dispatched directly to your registered account email.',
    guidanceTipLabel: isVi ? 'Lưu ý:' : 'Tip:',
    guidanceTipBody: isVi
      ? 'Kiểm tra cả thư mục Spam hoặc Quảng cáo nếu bạn chưa thấy mã OTP sau 60 giây.'
      : 'Check your Spam or Promotions folder if you do not see the 6-digit OTP code within 60 seconds.',
    securityDeskLabel: isVi ? 'Hỗ trợ Bảo mật:' : 'Enterprise Security Desk:',
    securityDeskStatus: isVi ? 'Hoạt động 24/7' : 'Active 24/7',
    contactSecOpsLabel: isVi ? 'Hướng dẫn Hỗ trợ' : 'Contact Support',
    supportCardTitle: isVi ? 'Cần hỗ trợ tài khoản?' : 'Need account support?',
    supportCardBody: isVi
      ? 'Xem hướng dẫn xử lý sự cố hoặc liên hệ bộ phận hỗ trợ Sophia AI.'
      : 'Review our recovery guide or contact the Sophia AI support desk.',
    highlights: [
      {
        id: 'zk-protocol',
        icon: 'verified_user',
        tone: 'primary',
        title: isVi ? 'Giao thức Zero-Knowledge' : 'Zero-Knowledge Protocol',
        description: isVi
          ? 'Mật khẩu mới được băm an toàn và không bao giờ lưu dưới dạng văn bản thuần.'
          : 'Your new credentials are hashed securely and never exposed during transit.',
      },
      {
        id: 'otp-validation',
        icon: 'key',
        tone: 'secondary',
        title: isVi ? 'Xác thực OTP 6 chữ số' : '6-Digit OTP Validation',
        description: isVi
          ? 'Xác minh trực tiếp qua Better Auth Email OTP trước khi cập nhật mật khẩu.'
          : 'Direct Better Auth Email OTP verification before any credential update.',
      },
    ],
    enclaveLabel: 'Sophia AI Factory Secure Enclave',
    tlsLabel: 'Encrypted TLS 1.3',
    footerCopyright: isVi
      ? '© 2026 Sophia AI Factory. Bảo lưu mọi quyền.'
      : '© 2026 Sophia AI Factory. All rights reserved.',
    privacyLabel: isVi ? 'Bảo mật' : 'Privacy Policy',
    termsLabel: isVi ? 'Điều khoản' : 'Terms of Service',
    supportLabel: isVi ? 'Hỗ trợ' : 'Support',
    rememberedKeyLabel: isVi ? 'Đã nhớ mật khẩu?' : 'Remembered your password?',
    toggleThemeLabel: isVi ? 'Đổi giao diện sáng/tối' : 'Toggle light/dark theme',
  };
}
