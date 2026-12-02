import type { Metadata } from 'next';
import React from 'react';
import { U02ScreenSwitch } from '@/components/stitch/v2/u02/u02-screen-switch';
import type { U02Locale } from '@/components/stitch/v2/u02/u02-contract';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isVi = locale !== 'en';
  const safeLocale: U02Locale = isVi ? 'vi' : 'en';

  return {
    title: isVi
      ? 'Khôi phục Tài khoản — Sophia AI Factory'
      : 'Account Recovery — Sophia AI Factory',
    description: isVi
      ? 'Nhập email đã đăng ký để nhận mã xác thực OTP 6 chữ số và đặt lại mật khẩu tài khoản Sophia AI Factory an toàn.'
      : 'Enter your registered email to receive a 6-digit OTP verification code and reset your Sophia AI Factory password securely.',
    robots: {
      index: false,
      follow: false,
    },
    alternates: {
      canonical: `/${safeLocale}/reset-password`,
      languages: {
        vi: '/vi/reset-password',
        en: '/en/reset-password',
      },
    },
  };
}

export default async function ResetPasswordPage(props: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await props.params;
  const safeLocale: U02Locale = locale === 'en' ? 'en' : 'vi';

  return <U02ScreenSwitch locale={safeLocale} />;
}
