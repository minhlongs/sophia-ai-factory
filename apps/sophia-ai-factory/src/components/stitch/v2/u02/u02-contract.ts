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

function pick<T>(isVi: boolean, vi: T, en: T): T {
  return isVi ? vi : en;
}

export function buildU02Content(locale: U02Locale): U02Content {
  const isVi = locale === 'vi';

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandBadge: pick(isVi, 'Khôi phục', 'Factory'),
    statusLabel: pick(isVi, 'Trạng thái: Bình thường', 'Status: Normal'),
    navLinks: [
      { id: 'overview', label: pick(isVi, 'Tổng quan', 'Overview'), href: '/' },
      { id: 'features', label: pick(isVi, 'Tính năng', 'Features'), href: '/features' },
      { id: 'pricing', label: pick(isVi, 'Bảng giá', 'Pricing'), href: '/pricing' },
      { id: 'guide', label: pick(isVi, 'Hướng dẫn', 'Documentation'), href: '/guide' },
    ],
    signInLabel: pick(isVi, 'Đăng nhập', 'Sign In'),
    backToSignInLabel: pick(isVi, 'Quay lại Đăng nhập', 'Back to Sign In'),
    protocolBadge: 'SEC-PROTOCOL 2.4',
    overline: pick(isVi, 'Cổng Khôi Phục Mã Hóa', 'Cryptographic Recovery Portal'),
    title: pick(isVi, 'Khôi phục Tài khoản', 'Account Recovery'),
    subtitle: pick(
      isVi,
      'Nhập email đã đăng ký để nhận mã xác thực OTP 6 chữ số và đặt lại mật khẩu an toàn.',
      'Enter your registered email to receive a 6-digit OTP verification code and reset your password securely.',
    ),
    stepBadge: pick(isVi, 'Bước 1 / 3', 'Step 1 of 3'),
    stepTitle: pick(isVi, 'Xác minh Danh tính', 'Verify Identity'),
    steps: {
      request: {
        index: 1,
        code: '01',
        badge: pick(isVi, 'Bước 1 / 3', 'Step 1 of 3'),
        title: pick(isVi, 'Xác minh Danh tính', 'Verify Identity'),
      },
      confirm: {
        index: 2,
        code: '02',
        badge: pick(isVi, 'Bước 2 / 3', 'Step 2 of 3'),
        title: pick(isVi, 'Nhập OTP & Mật khẩu mới', 'Verify OTP & New Password'),
      },
      success: {
        index: 3,
        code: '03',
        badge: pick(isVi, 'Bước 3 / 3', 'Step 3 of 3'),
        title: pick(isVi, 'Hoàn tất Khôi phục', 'Recovery Complete'),
      },
    },
    trustNoticeTitle: pick(isVi, 'Xác thực Zero-Knowledge', 'Zero-Knowledge Verification'),
    trustNoticeBody: pick(
      isVi,
      'Mã OTP chỉ có hiệu lực trong thời gian ngắn và được gửi trực tiếp tới email tài khoản của bạn.',
      'Verification OTP codes expire shortly and are dispatched directly to your registered account email.',
    ),
    guidanceTipLabel: pick(isVi, 'Lưu ý:', 'Tip:'),
    guidanceTipBody: pick(
      isVi,
      'Kiểm tra cả thư mục Spam hoặc Quảng cáo nếu bạn chưa thấy mã OTP sau 60 giây.',
      'Check your Spam or Promotions folder if you do not see the 6-digit OTP code within 60 seconds.',
    ),
    securityDeskLabel: pick(isVi, 'Hỗ trợ Bảo mật:', 'Enterprise Security Desk:'),
    securityDeskStatus: pick(isVi, 'Hoạt động 24/7', 'Active 24/7'),
    contactSecOpsLabel: pick(isVi, 'Hướng dẫn Hỗ trợ', 'Contact Support'),
    supportCardTitle: pick(isVi, 'Cần hỗ trợ tài khoản?', 'Need account support?'),
    supportCardBody: pick(
      isVi,
      'Xem hướng dẫn xử lý sự cố hoặc liên hệ bộ phận hỗ trợ Sophia AI.',
      'Review our recovery guide or contact the Sophia AI support desk.',
    ),
    highlights: [
      {
        id: 'zk-protocol',
        icon: 'verified_user',
        tone: 'primary',
        title: pick(isVi, 'Giao thức Zero-Knowledge', 'Zero-Knowledge Protocol'),
        description: pick(
          isVi,
          'Mật khẩu mới được băm an toàn và không bao giờ lưu dưới dạng văn bản thuần.',
          'Your new credentials are hashed securely and never exposed during transit.',
        ),
      },
      {
        id: 'otp-validation',
        icon: 'key',
        tone: 'secondary',
        title: pick(isVi, 'Xác thực OTP 6 chữ số', '6-Digit OTP Validation'),
        description: pick(
          isVi,
          'Xác minh trực tiếp qua Better Auth Email OTP trước khi cập nhật mật khẩu.',
          'Direct Better Auth Email OTP verification before any credential update.',
        ),
      },
    ],
    enclaveLabel: 'Sophia AI Factory Secure Enclave',
    tlsLabel: 'Encrypted TLS 1.3',
    footerCopyright: pick(
      isVi,
      '© 2026 Sophia AI Factory. Bảo lưu mọi quyền.',
      '© 2026 Sophia AI Factory. All rights reserved.',
    ),
    privacyLabel: pick(isVi, 'Bảo mật', 'Privacy Policy'),
    termsLabel: pick(isVi, 'Điều khoản', 'Terms of Service'),
    supportLabel: pick(isVi, 'Hỗ trợ', 'Support'),
    rememberedKeyLabel: pick(isVi, 'Đã nhớ mật khẩu?', 'Remembered your password?'),
    toggleThemeLabel: pick(isVi, 'Đổi giao diện sáng/tối', 'Toggle light/dark theme'),
  };
}
