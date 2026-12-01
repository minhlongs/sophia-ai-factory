export const dynamic = 'force-dynamic';

/**
 * Bilingual Privacy Policy & Data Processing Disclosure (/[locale]/privacy).
 *
 * Discloses actual data controller responsibilities, third-party processors
 * (Cloudflare Access/Workers/D1 and OpenRouter BYOK inference), AES-256-GCM
 * key encryption, retention window, and operational in-app Support & Data
 * Deletion request handling (72-hour SLA) without any unverified email address.
 *
 * @module app/[locale]/privacy/page
 */

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { M10ScreenSwitch } from '@/components/stitch/v2/m10/m10-screen-switch';

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) === 'en' ? 'en' : 'vi';
  const isVi = locale === 'vi';

  return {
    title: isVi
      ? 'Chính Sách Bảo Mật & Xử Lý Dữ Liệu — Sophia AI Factory'
      : 'Privacy Policy & Data Processing Notice — Sophia AI Factory',
    description: isVi
      ? 'Áp dụng cho Sophia AI Factory (vận hành bởi MekongMind), bao gồm môi trường Private Beta biệt lập, mã hóa khóa BYOK AES-256-GCM và cam kết xóa dữ liệu trong 72 giờ.'
      : 'Applies to Sophia AI Factory (operated by MekongMind), including the isolated Private Beta environment, AES-256-GCM BYOK encryption, and 72-hour data deletion SLA.',
  };
}

export default async function PrivacyPage() {
  const locale = (await getLocale()) === 'en' ? 'en' : 'vi';
  let ua = '';
  try {
    ua = (await headers()).get('user-agent') ?? '';
  } catch {
    ua = '';
  }
  const initialIsMobile = /Android|iPhone|iPod|Mobile/i.test(ua);

  return <M10ScreenSwitch initialIsMobile={initialIsMobile} locale={locale} />;
}
